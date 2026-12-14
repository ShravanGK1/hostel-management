import { Router, raw } from 'express'
import { createHmac, timingSafeEqual } from 'node:crypto'
import mongoose from 'mongoose'
import Razorpay from 'razorpay'
import PDFDocument from 'pdfkit'
import { authenticated, staff } from './auth.js'
import { brand, env, production } from './config.js'
import {
  Booking,
  Notification,
  Payment,
  RentInvoice,
  WebhookEvent,
} from './models.js'
import { confirmationEmail, confirmBooking } from './bookings.js'
import { audit, checkScope, ensure, HttpError, id, list, send } from './http.js'

const mockMode = () => !production && env.MOCK_PAYMENTS === 'true'
function gateway() {
  ensure(
    env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET,
    503,
    'Online payments are unavailable. Please contact the property team.',
  )
  return new Razorpay({
    key_id: env.RAZORPAY_KEY_ID,
    key_secret: env.RAZORPAY_KEY_SECRET,
  })
}
export function validSignature(payload, signature, secret) {
  if (
    !secret ||
    typeof signature !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(signature)
  )
    return false
  const expected = createHmac('sha256', secret).update(payload).digest()
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'))
}
function checkout(payment) {
  return {
    id: payment._id,
    orderId: payment.orderId,
    amount: payment.amountPaise,
    currency: payment.currency,
    mock: mockMode(),
    keyId: mockMode() ? null : env.RAZORPAY_KEY_ID,
  }
}
async function settle(payment, entity, session) {
  if (['paid', 'refunded', 'refund_pending'].includes(payment.status))
    return null
  ensure(
    entity.order_id === payment.orderId &&
      entity.amount === payment.amountPaise &&
      entity.currency === payment.currency &&
      entity.status === 'captured',
    422,
    'The captured payment does not match this order.',
  )
  let booking
  payment.providerPaymentId = entity.id
  payment.paidAt = new Date()
  payment.status = 'paid'
  if (payment.booking) {
    const current = await Booking.findById(payment.booking).session(session)
    if (!['confirmed', 'checked_in'].includes(current?.status)) {
      try {
        ensure(current, 409, 'Booking no longer exists.')
        booking = await confirmBooking(current, undefined, session)
      } catch (error) {
        if (error.status !== 409) throw error
        payment.status = 'refund_pending'
      }
    }
  }
  if (payment.invoice) {
    const invoice = await RentInvoice.findOneAndUpdate(
      { _id: payment.invoice, status: 'due' },
      { $set: { status: 'paid' } },
      { session },
    )
    if (!invoice) payment.status = 'refund_pending'
  }
  await payment.save({ session })
  await Notification.create(
    [
      {
        user: payment.user,
        title:
          payment.status === 'paid'
            ? 'Payment received'
            : 'Payment requires a refund',
        message:
          payment.status === 'paid'
            ? 'View the receipt in your payments portal.'
            : 'The reservation or invoice is no longer active. The team can track your refund.',
      },
    ],
    { session },
  )
  return booking
}
export const paymentRouter = Router()
paymentRouter.post(
  '/payments/create-order',
  authenticated,
  async (req, res) => {
    const bookingId = req.body.booking ? id(req.body.booking) : null
    const invoiceId = req.body.invoice ? id(req.body.invoice) : null
    ensure(
      Boolean(bookingId) !== Boolean(invoiceId),
      422,
      'Select one booking or rent invoice.',
    )
    const reference = bookingId
      ? { booking: bookingId }
      : { invoice: invoiceId }
    const owner = { user: req.user._id }
    const target = bookingId
      ? await Booking.findOne({
          _id: bookingId,
          ...owner,
          status: { $in: ['pending', 'payment_pending'] },
          holdExpires: { $gt: new Date() },
        })
      : await RentInvoice.findOne({ _id: invoiceId, ...owner, status: 'due' })
    ensure(target, 404, 'No payable booking or invoice was found.')
    const amountPaise = bookingId ? target.totalPaise : target.amountPaise
    ensure(
      amountPaise > 0,
      422,
      'This booking has no amount due. Contact the property team to confirm it.',
    )
    const razor = mockMode() ? null : gateway()
    let payment = await Payment.findOne(reference)
    if (payment?.orderId) {
      ensure(
        ['pending', 'failed'].includes(payment.status),
        409,
        'This payment is already settled.',
      )
      return send(res, checkout(payment))
    }
    if (!payment)
      payment = await Payment.create({
        ...reference,
        ...owner,
        property: target.property,
        amountPaise,
      })
    else {
      const stale = new Date(Date.now() - 120000)
      payment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          orderId: { $exists: false },
          $or: [
            { status: 'failed' },
            { status: 'creating', updatedAt: { $lte: stale } },
          ],
        },
        { $set: { status: 'creating', updatedAt: new Date() } },
        { new: true },
      )
      ensure(
        payment,
        409,
        'An order is already being created. Please try again shortly.',
      )
    }
    try {
      const order = razor
        ? await razor.orders.create({
            amount: amountPaise,
            currency: 'INR',
            receipt: String(payment._id),
          })
        : { id: 'mock_' + payment._id }
      payment.orderId = order.id
      payment.status = 'pending'
      await payment.save()
    } catch (error) {
      await Payment.updateOne(
        { _id: payment._id, orderId: { $exists: false } },
        { $set: { status: 'failed' } },
      )
      if (error instanceof HttpError) throw error
      throw new HttpError(
        502,
        'The payment provider could not create an order. Try again shortly.',
      )
    }
    if (bookingId)
      await Booking.updateOne(
        { _id: bookingId, status: 'pending' },
        { $set: { status: 'payment_pending' } },
      )
    send(res, checkout(payment), 201)
  },
)
paymentRouter.post('/payments/verify', authenticated, async (req, res) => {
  const payment = ensure(
    await Payment.findOne({ _id: id(req.body.payment), user: req.user._id }),
    404,
    'Payment not found.',
  )
  let entity
  if (
    mockMode() &&
    req.body.mock === true &&
    payment.orderId?.startsWith('mock_')
  ) {
    entity = {
      id: 'mock_payment_' + payment._id,
      order_id: payment.orderId,
      amount: payment.amountPaise,
      currency: payment.currency,
      status: 'captured',
    }
  } else {
    const paymentId = req.body.razorpay_payment_id
    ensure(
      typeof paymentId === 'string' &&
        /^pay_[a-zA-Z0-9]+$/.test(paymentId) &&
        req.body.razorpay_order_id === payment.orderId &&
        validSignature(
          payment.orderId + '|' + paymentId,
          req.body.razorpay_signature,
          env.RAZORPAY_KEY_SECRET,
        ),
      422,
      'Payment signature validation failed.',
    )
    try {
      entity = await gateway().payments.fetch(paymentId)
    } catch {
      throw new HttpError(502, 'Unable to check the payment with Razorpay.')
    }
    if (entity.status === 'authorized')
      return send(res, { status: 'pending' }, 202)
  }
  const booking = await mongoose.connection.transaction(async (session) => {
    const current = await Payment.findById(payment._id).session(session)
    return settle(current, entity, session)
  })
  if (booking) void confirmationEmail(booking)
  const current = await Payment.findById(payment._id).select('status').lean()
  send(res, { status: current.status })
})
export const webhook = [
  raw({ type: 'application/json', limit: '200kb' }),
  async (req, res) => {
    ensure(
      Buffer.isBuffer(req.body) &&
        validSignature(
          req.body,
          req.get('X-Razorpay-Signature'),
          env.RAZORPAY_WEBHOOK_SECRET,
        ),
      401,
      'Invalid webhook signature.',
    )
    const eventId = req.get('X-Razorpay-Event-Id')
    ensure(
      eventId && eventId.length <= 150,
      422,
      'Webhook event identifier is missing.',
    )
    let event
    try {
      event = JSON.parse(req.body)
    } catch {
      throw new HttpError(400, 'Malformed webhook payload.')
    }
    ensure(
      typeof event.event === 'string',
      422,
      'Webhook event type is missing.',
    )
    let confirmed
    try {
      confirmed = await mongoose.connection.transaction(async (session) => {
        if (await WebhookEvent.exists({ eventId }).session(session)) return null
        const entity = event.payload?.payment?.entity
        let booking
        if (
          entity &&
          ['payment.captured', 'payment.failed', 'order.paid'].includes(
            event.event,
          )
        ) {
          const payment = await Payment.findOne({
            orderId: entity.order_id,
          }).session(session)
          if (
            payment &&
            event.event === 'payment.failed' &&
            ['creating', 'pending'].includes(payment.status)
          ) {
            payment.status = 'failed'
            await payment.save({ session })
          } else if (payment && entity.status === 'captured')
            booking = await settle(payment, entity, session)
        }
        const refund = event.payload?.refund?.entity
        if (
          refund &&
          ['refund.processed', 'refund.failed'].includes(event.event)
        ) {
          const filter = {
            providerPaymentId: refund.payment_id,
            amountPaise: refund.amount,
            status: { $in: ['paid', 'refund_pending'] },
          }
          if (event.event === 'refund.processed')
            await Payment.updateOne(
              filter,
              { $set: { status: 'refunded', refundId: refund.id } },
              { session },
            )
          else
            await Payment.updateOne(
              { ...filter, refundId: refund.id },
              { $set: { status: 'refund_pending' }, $unset: { refundId: 1 } },
              { session },
            )
        }
        await WebhookEvent.create(
          [{ eventId, kind: event.event, processedAt: new Date() }],
          { session },
        )
        return booking
      })
    } catch (error) {
      if (error.code !== 11000 || !(await WebhookEvent.exists({ eventId })))
        throw error
    }
    if (confirmed) void confirmationEmail(confirmed)
    send(res, { accepted: true })
  },
]
paymentRouter.get('/payments/history', authenticated, async (req, res) => {
  const [payments, invoices] = await Promise.all([
    list(Payment, { user: req.user._id }, req.query, {
      populate: { path: 'property', select: 'name' },
    }),
    RentInvoice.find({ user: req.user._id, status: { $ne: 'void' } })
      .populate('property', 'name')
      .sort({ dueAt: 1 })
      .limit(100)
      .lean(),
  ])
  send(res, { ...payments, invoices })
})
paymentRouter.get('/payments/:id/receipt', authenticated, async (req, res) => {
  const payment = ensure(
    await Payment.findOne({
      _id: id(req.params.id),
      status: { $in: ['paid', 'refunded'] },
      ...(req.user.role === 'admin'
        ? {}
        : req.user.role === 'manager'
          ? { property: { $in: req.user.assignedProperties } }
          : { user: req.user._id }),
    })
      .populate('property', 'name')
      .populate('user', 'name email')
      .lean(),
    404,
    'Receipt not found.',
  )
  res
    .type('application/pdf')
    .attachment('payment-receipt-' + payment._id + '.pdf')
  const pdf = new PDFDocument({ margin: 50 })
  pdf.pipe(res)
  pdf
    .fontSize(24)
    .fillColor('#163D35')
    .text(brand + ' payment receipt')
  pdf.moveDown().fontSize(12).fillColor('#222222')
  const entries = [
    ['Reference', payment._id],
    ['Property', payment.property?.name],
    ['Resident', payment.user?.name],
    ['Status', payment.status],
    ['Paid on', payment.paidAt?.toISOString().slice(0, 10)],
    ['Amount', 'INR ' + (payment.amountPaise / 100).toFixed(2)],
  ]
  for (const [label, value] of entries)
    pdf.text(label + ': ' + (value || '—')).moveDown(0.7)
  pdf.end()
})
paymentRouter.post('/admin/payments/:id/refund', ...staff, async (req, res) => {
  const target = id(req.params.id)
  const payment = ensure(
    await Payment.findById(target),
    404,
    'Payment not found.',
  )
  checkScope(req.user, payment.property)
  ensure(
    ['paid', 'refund_pending'].includes(payment.status) &&
      payment.providerPaymentId &&
      !payment.refundId,
    409,
    'This transaction cannot be refunded now.',
  )
  const claim = await Payment.findOneAndUpdate(
    { _id: target, status: payment.status, refundId: { $exists: false } },
    { $set: { refundId: 'processing', status: 'refund_pending' } },
    { new: true },
  )
  ensure(claim, 409, 'A refund is already in progress.')
  const isMock = mockMode() && payment.providerPaymentId.startsWith('mock_')
  let refund
  try {
    refund = isMock
      ? { id: 'mock_refund_' + target, status: 'processed' }
      : await gateway().payments.refund(payment.providerPaymentId, {
          amount: payment.amountPaise,
          receipt: String(target),
        })
  } catch (error) {
    if (
      (error.statusCode >= 400 && error.statusCode < 500) ||
      error instanceof HttpError
    )
      await Payment.updateOne(
        { _id: target, refundId: 'processing' },
        { $unset: { refundId: 1 } },
      )
    throw new HttpError(
      502,
      'Refund could not be confirmed. Verify its status with the payment provider.',
    )
  }
  await Payment.updateOne(
    { _id: target, refundId: 'processing' },
    {
      $set: {
        refundId: refund.id,
        status: refund.status === 'processed' ? 'refunded' : 'refund_pending',
      },
    },
  )
  await audit(req.user, 'refund', 'payment', target)
  send(res, await Payment.findById(target).lean())
})
