import { Router } from 'express'
import mongoose from 'mongoose'
import { body } from 'express-validator'
import { authenticated, phoneRule, staff } from './auth.js'
import {
  Bed,
  Booking,
  BookingEmail,
  Notification,
  Payment,
  Property,
  Reservation,
  RentInvoice,
  Room,
  User,
} from './models.js'
import {
  activeBookings,
  addMonths,
  day,
  parseDate,
  publicProperties,
  startOfDay,
} from './inventory.js'
import { audit, checkScope, ensure, id, list, send, validate } from './http.js'
import { brand, env, logger, production } from './config.js'
import { mailEnabled, notify } from './mail.js'
import { bookingInvoicePdf, invoicePaymentLines } from './booking-invoice.js'

const holdMinutes = 20
const relations = [
  { path: 'property', select: 'name slug locality city' },
  { path: 'room', select: 'number name capacity' },
  { path: 'bed', select: 'number' },
]
export const bookingRouter = Router()
export async function expireReservations() {
  await Booking.updateMany(
    {
      status: { $in: ['pending', 'payment_pending'] },
      holdExpires: { $lte: new Date() },
    },
    {
      $set: { status: 'expired' },
      $push: { history: { status: 'expired', at: new Date() } },
    },
  )
}
export async function lockBed(bedId, session) {
  return ensure(
    await Bed.findOneAndUpdate(
      { _id: bedId, active: true },
      { $inc: { revision: 1 } },
      { new: true, session },
    ),
    409,
    'That bed is unavailable.',
  )
}
export async function confirmBooking(booking, actor, session) {
  const now = new Date()
  ensure(
    ['pending', 'payment_pending'].includes(booking.status) &&
      booking.holdExpires > now,
    409,
    'The reservation has expired.',
  )
  const bed = await lockBed(booking.bed, session)
  const room = await Room.findOne({
    _id: bed.room,
    maintenance: false,
  }).session(session)
  ensure(room, 409, 'That room is unavailable.')
  ensure(
    !(await Booking.exists({
      _id: { $ne: booking._id },
      bed: bed._id,
      ...activeBookings(booking.start, booking.end, now),
    }).session(session)),
    409,
    'That bed is reserved for these dates.',
  )
  booking.status = 'confirmed'
  booking.history.push({ status: 'confirmed', at: now, by: actor })
  await booking.save({ session })
  await Reservation.deleteOne({ booking: booking._id }, { session })
  await User.updateOne(
    { _id: booking.user, role: 'customer' },
    { $set: { role: 'resident' } },
    { session },
  )
  const months = Array.from(
    { length: Math.max(0, (booking.months ?? 1) - 1) },
    (_, index) => ({
      user: booking.user,
      property: booking.property,
      booking: booking._id,
      dueAt: addMonths(booking.start, index + 1),
      amountPaise: booking.rentPaise,
    }),
  )
  if (months.length) await RentInvoice.insertMany(months, { session })
  const duration = confirmedDuration(booking)
  const dates =
    booking.start.toISOString().slice(0, 10) +
    ' to ' +
    booking.end.toISOString().slice(0, 10)
  await Notification.create(
    [
      {
        user: booking.user,
        title: 'Booking confirmed',
        message:
          'Your booking ' +
          booking._id +
          ' is confirmed for ' +
          duration +
          ' (' +
          dates +
          ').',
      },
    ],
    { session },
  )
  const property = await Property.findById(booking.property)
    .select('name address')
    .session(session)
    .lean()
  const customer = await User.findById(booking.user)
    .select('email')
    .session(session)
    .lean()
  const adminEmail = env.BOOKING_ADMIN_EMAIL?.trim().toLowerCase()
  const smtpAccount = env.SMTP_USER?.trim().toLowerCase()
  const adminEmails = adminEmail
    ? [adminEmail === 'same-as-sender' ? smtpAccount || adminEmail : adminEmail]
    : await User.distinct('email', { role: 'admin' }).session(session)
  const recipients = new Set([customer?.email, ...adminEmails].filter(Boolean))
  if (recipients.size) {
    const body = [
      'Booking ' + booking._id + ' is confirmed.',
      'Branch: ' + (property?.name || brand),
      ...(property?.address ? ['Address: ' + property.address] : []),
      'Room: ' + (room.name || room.number),
      'Bed: ' + bed.number,
      'Stay: ' + duration + ' (' + dates + ')',
    ]
    await BookingEmail.insertMany(
      [...recipients].map((to) => ({
        booking: booking._id,
        to,
        subject: 'Booking confirmed',
        body: [
          ...body,
          to === customer?.email
            ? 'Sign in to view your confirmed booking.'
            : 'Guest account: ' +
              (customer?.email || 'See the booking in the admin portal.'),
        ].join('\n'),
        invoice:
          to === customer?.email
            ? invoiceDetails(booking, property, room, bed)
            : null,
        nextAttempt: now,
      })),
      { session },
    )
  }
  return booking
}

function confirmedDuration(booking) {
  const { start, end, months, nights } = booking
  const legacyNights =
    !nights && months === 1 && addMonths(start, 1).valueOf() !== end.valueOf()
  const nightly = nights ?? (legacyNights ? Math.round((end - start) / day) : 0)
  const count = nightly || months
  return count + ' ' + (nightly ? 'night' : 'month') + (count === 1 ? '' : 's')
}

function invoiceDetails(booking, property, room, bed) {
  const depositPaise = booking.depositPaise ?? 0
  const feePaise = booking.feePaise ?? 0
  return {
    branch: property?.name || brand,
    address: property?.address,
    customer: booking.contactName,
    room: room?.name || room?.number || 'See your booking',
    bed: bed?.number || 'See your booking',
    start: booking.start,
    end: booking.end,
    duration: confirmedDuration(booking),
    rentPaise: booking.totalPaise - depositPaise - feePaise,
    depositPaise,
    feePaise,
    totalPaise: booking.totalPaise,
  }
}

async function invoiceForEmail(mail, recipient) {
  if (mail.invoice !== undefined) return mail.invoice
  const booking = await Booking.findById(mail.booking)
    .populate({ path: 'user', select: 'email', match: { email: recipient } })
    .populate('property', 'name address')
    .populate('room', 'name number')
    .populate('bed', 'number')
    .lean()
  if (!booking?.user) return null
  return invoiceDetails(booking, booking.property, booking.room, booking.bed)
}

async function sendBookingEmail(mail, recipient) {
  try {
    const invoice = await invoiceForEmail(mail, recipient)
    if (!invoice) return notify(recipient, mail.subject, mail.body)
    const payment = await Payment.findOne({ booking: mail.booking })
      .select('status amountPaise')
      .lean()
    const paymentLines = invoicePaymentLines(invoice, payment)
    const content = await bookingInvoicePdf(
      mail.booking,
      recipient,
      invoice,
      paymentLines,
    )
    const body = [
      mail.body,
      ...paymentLines,
      'See the attached PDF booking invoice.',
    ].join('\n')
    return notify(recipient, mail.subject, body, [
      {
        filename: 'booking-invoice-' + mail.booking + '.pdf',
        content,
        contentType: 'application/pdf',
      },
    ])
  } catch (error) {
    logger.warn({ name: error.name }, 'Booking email could not be prepared')
    return false
  }
}

export async function deliverBookingEmails(bookingId) {
  if (!mailEnabled) return
  for (let index = 0; index < 20; index += 1) {
    const now = new Date()
    const mail = await BookingEmail.findOneAndUpdate(
      {
        sentAt: null,
        nextAttempt: { $lte: now },
        ...(bookingId ? { booking: bookingId } : {}),
      },
      {
        $set: { nextAttempt: new Date(now.valueOf() + 120000) },
        $inc: { attempts: 1 },
      },
      { new: true, sort: { nextAttempt: 1 } },
    ).lean()
    if (!mail) return
    const recipient =
      mail.to === 'same-as-sender'
        ? env.SMTP_USER?.trim().toLowerCase()
        : mail.to
    const duplicate =
      recipient &&
      mail.to !== recipient &&
      (await BookingEmail.exists({ booking: mail.booking, to: recipient }))
    const sent = Boolean(
      duplicate || (recipient && (await sendBookingEmail(mail, recipient))),
    )
    const delay = 60000 * 2 ** Math.min(mail.attempts - 1, 6)
    await BookingEmail.updateOne(
      { _id: mail._id, attempts: mail.attempts },
      {
        $set: sent
          ? { sentAt: new Date() }
          : { nextAttempt: new Date(Date.now() + delay) },
      },
    )
  }
}
export async function confirmationEmail(booking) {
  if (!booking) return
  try {
    await deliverBookingEmails(booking._id)
  } catch (error) {
    logger.warn({ name: error.name }, 'Booking email worker could not complete')
  }
}
bookingRouter.post(
  '/bookings',
  authenticated,
  body('contactName')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage('Enter your full name.'),
  phoneRule('phone'),
  validate,
  async (req, res) => {
    const propertyId = id(req.body.property),
      roomId = id(req.body.room)
    const requestedBed = req.body.bed ? id(req.body.bed) : null
    const start = parseDate(req.body.start)
    const hasNights = req.body.nights !== undefined
    const hasMonths = req.body.months !== undefined
    const duration = hasNights ? req.body.nights : req.body.months
    const count =
      typeof duration === 'number' || typeof duration === 'string'
        ? Number(duration)
        : NaN
    ensure(
      hasNights !== hasMonths &&
        Number.isInteger(count) &&
        count >= 1 &&
        count <= (hasNights ? 29 : 24),
      422,
      'Choose 1–24 months or 1–29 nights.',
    )
    const nights = hasNights ? count : undefined
    const months = hasMonths ? count : undefined
    ensure(
      start >= startOfDay() && start <= addMonths(startOfDay(), 24),
      422,
      'Choose an upcoming move-in date within 24 months.',
    )
    const end = nights
      ? new Date(start.valueOf() + nights * day)
      : addMonths(start, months)
    const booking = await mongoose.connection.transaction(async (session) => {
      const property = ensure(
        await Property.findOne({
          _id: propertyId,
          ...publicProperties,
        }).session(session),
        404,
        'Property not found.',
      )
      ensure(
        !production || !property.previewInventory,
        409,
        'Contact the branch to verify room availability.',
      )
      if (nights)
        ensure(
          property.stayTypes.includes('short'),
          422,
          'This property does not offer nightly stays.',
        )
      else
        ensure(
          property.stayTypes.includes('long'),
          422,
          'This property does not offer monthly stays.',
        )
      const room = ensure(
        await Room.findOne({
          _id: roomId,
          property: propertyId,
          maintenance: false,
        }).session(session),
        404,
        'Room unavailable.',
      )
      const candidates = await Bed.find({
        room: roomId,
        active: true,
        ...(requestedBed ? { _id: requestedBed } : {}),
      })
        .sort({ number: 1 })
        .session(session)
      let bed
      const now = new Date()
      for (const candidate of candidates) {
        const busy = await Booking.exists({
          bed: candidate._id,
          ...activeBookings(start, end, now),
        }).session(session)
        if (!busy) {
          bed = await lockBed(candidate._id, session)
          break
        }
      }
      ensure(bed, 409, 'No beds are available for these dates.')
      const holdExpires = new Date(Date.now() + holdMinutes * 60000)
      const feePaise = room.feePaise || 0
      const firstRent = nights
        ? Math.ceil((room.rentPaise * nights) / 30)
        : room.rentPaise
      const [created] = await Booking.create(
        [
          {
            user: req.user._id,
            property: propertyId,
            room: roomId,
            bed: bed._id,
            start,
            end,
            months,
            nights,
            contactName: req.body.contactName,
            phone: req.body.phone,
            holdExpires,
            rentPaise: room.rentPaise,
            depositPaise: room.depositPaise,
            feePaise,
            totalPaise: firstRent + room.depositPaise + feePaise,
            history: [{ status: 'pending', at: now, by: req.user._id }],
          },
        ],
        { session },
      )
      await Reservation.create(
        [{ booking: created._id, bed: bed._id, expiresAt: holdExpires }],
        { session },
      )
      return created
    })
    void notify(
      req.user.email,
      'Booking request received',
      'Your room is held for ' +
        holdMinutes +
        ' minutes. Sign in to view the reservation and payment options.',
    )
    send(res, booking, 201)
  },
)
bookingRouter.get('/bookings/my-bookings', authenticated, async (req, res) => {
  await expireReservations()
  send(
    res,
    await list(Booking, { user: req.user._id }, req.query, {
      populate: relations,
    }),
  )
})
bookingRouter.get('/bookings/:id', authenticated, async (req, res) => {
  await expireReservations()
  send(
    res,
    ensure(
      await Booking.findOne({ _id: id(req.params.id), user: req.user._id })
        .populate(relations)
        .lean(),
      404,
      'Booking not found.',
    ),
  )
})
bookingRouter.patch('/bookings/:id/cancel', authenticated, async (req, res) => {
  const target = id(req.params.id)
  const booking = await mongoose.connection.transaction(async (session) => {
    const item = ensure(
      await Booking.findOneAndUpdate(
        {
          _id: target,
          user: req.user._id,
          status: { $in: ['pending', 'payment_pending'] },
        },
        {
          $set: { status: 'cancelled' },
          $push: {
            history: { status: 'cancelled', at: new Date(), by: req.user._id },
          },
        },
        { new: true, session },
      ),
      409,
      'Only active pending reservations can be cancelled here.',
    )
    await Reservation.deleteOne({ booking: target }, { session })
    return item
  })
  send(res, booking)
})
const transitions = {
  pending: ['confirmed', 'rejected', 'cancelled'],
  payment_pending: ['confirmed', 'rejected', 'cancelled'],
  confirmed: ['checked_in', 'cancelled'],
  checked_in: ['checked_out'],
}
bookingRouter.patch(
  '/admin/bookings/:id/status',
  ...staff,
  async (req, res) => {
    const target = id(req.params.id)
    const next = req.body.status
    const booking = await mongoose.connection.transaction(async (session) => {
      const current = ensure(
        await Booking.findById(target).session(session),
        404,
        'Booking not found.',
      )
      checkScope(req.user, current.property)
      ensure(
        transitions[current.status]?.includes(next),
        409,
        'That booking status transition is unavailable.',
      )
      if (next === 'confirmed')
        await confirmBooking(current, req.user._id, session)
      else {
        current.status = next
        current.history.push({ status: next, at: new Date(), by: req.user._id })
        await current.save({ session })
        if (['cancelled', 'rejected', 'checked_out'].includes(next)) {
          await Reservation.deleteOne({ booking: target }, { session })
          await RentInvoice.updateMany(
            { booking: target, status: 'due' },
            { $set: { status: 'void' } },
            { session },
          )
        }
      }
      await audit(req.user, 'status:' + next, 'booking', target, session)
      return current
    })
    if (next === 'confirmed') void confirmationEmail(booking)
    send(res, booking)
  },
)
