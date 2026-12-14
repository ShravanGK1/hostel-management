import { Router } from 'express'
import multer from 'multer'
import { v2 as cloudinary } from 'cloudinary'
import mongoose from 'mongoose'
import { staff, allow } from './auth.js'
import { env } from './config.js'
import {
  Announcement,
  Amenity,
  AuditLog,
  Bed,
  Booking,
  Enquiry,
  Event,
  FAQ,
  Gallery,
  Payment,
  Property,
  RentInvoice,
  Review,
  Room,
  ServiceRequest,
  Setting,
  Testimonial,
  User,
  VisitRequest,
} from './models.js'
import {
  audit,
  checkScope,
  ensure,
  id,
  list,
  pattern,
  propertyScope,
  send,
  take,
} from './http.js'
import { activeBookings, addMonths, startOfDay } from './inventory.js'
import { expireReservations, lockBed } from './bookings.js'

export const adminRouter = Router()
adminRouter.use('/admin', ...staff)
const staffList = {
  properties: { model: Property, property: true },
  rooms: { model: Room, relations: { path: 'property', select: 'name' } },
  beds: {
    model: Bed,
    relations: [
      { path: 'room', select: 'number name capacity' },
      { path: 'property', select: 'name' },
    ],
  },
  bookings: {
    model: Booking,
    relations: [
      { path: 'property', select: 'name' },
      { path: 'user', select: 'name email' },
      { path: 'room', select: 'number' },
      { path: 'bed', select: 'number' },
    ],
  },
  payments: {
    model: Payment,
    relations: [
      { path: 'property', select: 'name' },
      { path: 'user', select: 'name email' },
    ],
  },
  invoices: {
    model: RentInvoice,
    relations: [
      { path: 'property', select: 'name' },
      { path: 'user', select: 'name email' },
    ],
  },
  enquiries: {
    model: Enquiry,
    relations: { path: 'property', select: 'name' },
  },
  visits: {
    model: VisitRequest,
    relations: { path: 'property', select: 'name' },
  },
  services: {
    model: ServiceRequest,
    relations: [
      { path: 'property', select: 'name' },
      { path: 'user', select: 'name email' },
    ],
  },
  reviews: { model: Review, relations: { path: 'property', select: 'name' } },
}
for (const [name, { model, property, relations }] of Object.entries(staffList))
  adminRouter.get('/admin/' + name, async (req, res) => {
    if (name === 'bookings') await expireReservations()
    const filter =
      property && req.user.role === 'manager'
        ? { _id: { $in: req.user.assignedProperties } }
        : property
          ? {}
          : propertyScope(req.user)
    if (
      typeof req.query.status === 'string' &&
      !property &&
      !['rooms', 'beds', 'reviews'].includes(name)
    )
      filter.status = req.query.status
    if (property && typeof req.query.q === 'string')
      filter.name = new RegExp(pattern(req.query.q.slice(0, 100)), 'i')
    send(res, await list(model, filter, req.query, { populate: relations }))
  })
adminRouter.get('/admin/residents', async (req, res) => {
  const scope = propertyScope(req.user)
  const records =
    req.user.role === 'manager' ? await Booking.distinct('user', scope) : []
  const filter =
    req.user.role === 'manager'
      ? { _id: { $in: records } }
      : { role: { $ne: 'admin' } }
  if (typeof req.query.q === 'string')
    filter.name = new RegExp(pattern(req.query.q.slice(0, 100)), 'i')
  const result = await list(User, filter, req.query)
  const accountIds = result.items.map((item) => item._id)
  const [stays, invoices] = await Promise.all([
    Booking.find({
      ...scope,
      user: { $in: accountIds },
      status: { $in: ['confirmed', 'checked_in'] },
    })
      .select('user property room status start')
      .sort({ status: 1, start: 1 })
      .populate('property', 'name')
      .populate('room', 'number')
      .lean(),
    RentInvoice.aggregate([
      { $match: { ...scope, user: { $in: accountIds }, status: 'due' } },
      {
        $group: {
          _id: '$user',
          balancePaise: { $sum: '$amountPaise' },
          nextDue: { $min: '$dueAt' },
        },
      },
    ]),
  ])
  const currentStays = new Map()
  for (const stay of stays) {
    const key = String(stay.user)
    if (!currentStays.has(key)) currentStays.set(key, stay)
  }
  const balances = new Map(
    invoices.map((invoice) => [String(invoice._id), invoice]),
  )
  result.items = result.items.map((item) => {
    const { _id, name, email, phone, role, assignedProperties } = item
    return {
      _id,
      name,
      email,
      phone,
      role,
      assignedProperties,
      stay: currentStays.get(String(_id)),
      balance: balances.get(String(_id)),
    }
  })
  send(res, result)
})
adminRouter.get('/admin/audit-logs', allow('admin'), async (req, res) =>
  send(res, await list(AuditLog, {}, req.query)),
)
adminRouter.patch('/admin/enquiries/:id', async (req, res) => {
  const item = ensure(
    await Enquiry.findById(id(req.params.id)),
    404,
    'Enquiry not found.',
  )
  checkScope(req.user, item.property)
  item.status = req.body.status
  await item.save()
  await audit(req.user, 'status:' + item.status, 'enquiry', item._id)
  send(res, item)
})
adminRouter.patch('/admin/reviews/:id', async (req, res) => {
  ensure(
    typeof req.body.published === 'boolean',
    422,
    'Specify whether the review is published.',
  )
  const target = id(req.params.id)
  const review = await mongoose.connection.transaction(async (session) => {
    const item = ensure(
      await Review.findById(target).session(session),
      404,
      'Review not found.',
    )
    checkScope(req.user, item.property)
    item.published = req.body.published
    await item.save({ session })
    const [rating] = await Review.aggregate([
      { $match: { property: item.property, published: true } },
      { $group: { _id: null, value: { $avg: '$rating' } } },
    ]).session(session)
    await Property.updateOne(
      { _id: item.property },
      { $set: { rating: Math.round((rating?.value || 0) * 10) / 10 } },
      { session },
    )
    await audit(req.user, 'moderate', 'review', item._id, session)
    return item
  })
  send(res, review)
})
adminRouter.patch('/admin/bookings/:id/transfer', async (req, res) => {
  const target = id(req.params.id),
    destination = id(req.body.bed)
  const booking = await mongoose.connection.transaction(async (session) => {
    const item = ensure(
      await Booking.findById(target).session(session),
      404,
      'Booking not found.',
    )
    checkScope(req.user, item.property)
    ensure(
      ['confirmed', 'checked_in'].includes(item.status),
      409,
      'Only confirmed or checked-in stays can be transferred.',
    )
    const bed = await lockBed(destination, session)
    ensure(
      String(bed.property) === String(item.property) &&
        (await Room.exists({ _id: bed.room, maintenance: false }).session(
          session,
        )),
      422,
      'Choose a bed in an active room at this property.',
    )
    ensure(
      !(await Booking.exists({
        _id: { $ne: target },
        bed: bed._id,
        ...activeBookings(item.start, item.end),
      }).session(session)),
      409,
      'This bed overlaps another booking.',
    )
    item.bed = bed._id
    item.room = bed.room
    await item.save({ session })
    await audit(req.user, 'transfer', 'booking', target, session)
    return item
  })
  send(res, booking)
})
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 6 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    callback(
      null,
      ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype),
    )
  },
})
adminRouter.post(
  '/admin/uploads',
  allow('admin'),
  upload.single('image'),
  async (req, res) => {
    ensure(req.file, 422, 'Upload a JPEG, PNG or WebP image up to 6 MB.')
    const buffer = req.file.buffer
    const recognized =
      buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ||
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) ||
      (buffer.toString('ascii', 0, 4) === 'RIFF' &&
        buffer.toString('ascii', 8, 12) === 'WEBP')
    ensure(recognized, 422, 'The file does not match a supported image format.')
    ensure(
      env.CLOUDINARY_CLOUD_NAME &&
        env.CLOUDINARY_API_KEY &&
        env.CLOUDINARY_API_SECRET,
      503,
      'Cloudinary upload is unavailable.',
    )
    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    })
    const uploaded = await new Promise((resolve, reject) =>
      cloudinary.uploader
        .upload_stream(
          {
            folder: 'staynest',
            resource_type: 'image',
            allowed_formats: ['jpg', 'png', 'webp'],
          },
          (error, result) => (error ? reject(error) : resolve(result)),
        )
        .end(buffer),
    )
    const url = uploaded.secure_url.replace(
      '/upload/',
      '/upload/f_auto,q_auto,w_1600,c_limit/',
    )
    await audit(req.user, 'upload', 'image', uploaded.public_id)
    send(res, { url }, 201)
  },
)
const contentModels = {
  faqs: [FAQ, ['property', 'question', 'answer', 'published', 'order']],
  gallery: [Gallery, ['property', 'title', 'category', 'url', 'published']],
  amenities: [Amenity, ['name', 'description']],
  announcements: [Announcement, ['property', 'title', 'body', 'published']],
  events: [Event, ['property', 'title', 'body', 'date', 'published']],
  testimonials: [Testimonial, ['name', 'quote', 'published']],
  settings: [Setting, ['key', 'value']],
}
const publicSettings = ['contactEmail', 'contactPhone', 'whatsapp', 'address']
export const contents = Router()
for (const [name, [model, fields]] of Object.entries(contentModels)) {
  if (!['announcements', 'events', 'settings'].includes(name))
    contents.get('/' + name, async (req, res) => {
      const filter = name === 'amenities' ? {} : { published: true }
      if (name === 'faqs') filter.property = { $exists: false }
      if (name === 'gallery' && typeof req.query.category === 'string')
        filter.category = req.query.category
      send(
        res,
        await model
          .find(filter)
          .sort(name === 'faqs' ? { order: 1 } : { createdAt: -1 })
          .limit(150)
          .lean(),
      )
    })
  adminRouter.get('/admin/content/' + name, allow('admin'), async (req, res) =>
    send(res, await list(model, {}, req.query)),
  )
  for (const method of ['post', 'patch', 'delete'])
    adminRouter[method](
      '/admin/content/' + name + (method === 'post' ? '' : '/:id'),
      allow('admin'),
      async (req, res) => {
        const fieldsToUpdate = take(req.body || {}, fields)
        if (name === 'settings' && fieldsToUpdate.key)
          ensure(
            publicSettings.includes(fieldsToUpdate.key),
            422,
            'Choose a supported setting key.',
          )
        const item =
          method === 'post'
            ? await model.create(fieldsToUpdate)
            : method === 'patch'
              ? await model.findByIdAndUpdate(
                  id(req.params.id),
                  { $set: fieldsToUpdate },
                  { new: true, runValidators: true },
                )
              : await model.findByIdAndDelete(id(req.params.id))
        ensure(item, 404, 'Content item not found.')
        await audit(req.user, method, name, item._id)
        send(res, item, method === 'post' ? 201 : 200)
      },
    )
}
contents.get('/settings', async (req, res) => {
  const items = await Setting.find({ key: { $in: publicSettings } }).lean()
  send(res, Object.fromEntries(items.map(({ key, value }) => [key, value])))
})
function csv(value) {
  let string = String(value ?? '')
  if (/^\s*[=+\-@\t\r]/.test(string)) string = "'" + string
  return '"' + string.replaceAll('"', '""') + '"'
}
for (const [name, Model, keys] of [
  [
    'bookings',
    Booking,
    ['_id', 'property', 'user', 'bed', 'status', 'start', 'end', 'totalPaise'],
  ],
  [
    'payments',
    Payment,
    [
      '_id',
      'property',
      'user',
      'status',
      'amountPaise',
      'currency',
      'paidAt',
      'refundId',
    ],
  ],
])
  adminRouter.get('/admin/' + name + '/export', async (req, res) => {
    res.type('text/csv').attachment(name + '.csv')
    res.write(keys.map(csv).join(',') + '\r\n')
    const cursor = Model.find({
      ...propertyScope(req.user),
      ...(typeof req.query.status === 'string'
        ? { status: req.query.status }
        : {}),
    })
      .select(keys.join(' '))
      .lean()
      .cursor()
    for await (const item of cursor)
      res.write(
        keys
          .map((key) =>
            csv(
              item[key] instanceof Date ? item[key].toISOString() : item[key],
            ),
          )
          .join(',') + '\r\n',
      )
    res.end()
  })
async function analytics(user) {
  const scope = propertyScope(user)
  const propertyFilter =
    user.role === 'manager'
      ? { _id: { $in: user.assignedProperties }, archived: false }
      : { archived: false }
  const now = startOfDay(),
    month = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)),
    sixMonths = addMonths(month, -5)
  const [
    totalProperties,
    totalRooms,
    totalBeds,
    occupied,
    paid,
    invoices,
    residents,
    upcoming,
    complaints,
    enquiries,
    revenue,
    trends,
    rooms,
    services,
    propertyRevenue,
    occupancy,
  ] = await Promise.all([
    Property.countDocuments(propertyFilter),
    Room.countDocuments(scope),
    Bed.countDocuments({ ...scope, active: true }),
    Booking.distinct('bed', {
      ...scope,
      status: { $in: ['confirmed', 'checked_in'] },
      start: { $lte: now },
      end: { $gt: now },
    }),
    Payment.aggregate([
      { $match: { ...scope, status: 'paid', paidAt: { $gte: month } } },
      { $group: { _id: null, total: { $sum: '$amountPaise' } } },
    ]),
    RentInvoice.aggregate([
      {
        $match: {
          ...scope,
          status: 'due',
          dueAt: { $lt: addMonths(month, 1) },
        },
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$amountPaise' },
          count: { $sum: 1 },
        },
      },
    ]),
    Booking.distinct('user', { ...scope, status: 'checked_in' }),
    Booking.countDocuments({
      ...scope,
      status: 'confirmed',
      start: { $gte: now, $lt: new Date(now.valueOf() + 7 * 86400000) },
    }),
    ServiceRequest.countDocuments({
      ...scope,
      status: { $in: ['open', 'in_progress'] },
    }),
    Enquiry.countDocuments({ ...scope, status: 'new' }),
    Payment.aggregate([
      { $match: { ...scope, status: 'paid', paidAt: { $gte: sixMonths } } },
      {
        $group: {
          _id: { $dateToString: { date: '$paidAt', format: '%Y-%m' } },
          value: { $sum: '$amountPaise' },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Booking.aggregate([
      { $match: { ...scope, createdAt: { $gte: sixMonths } } },
      {
        $group: {
          _id: { $dateToString: { date: '$createdAt', format: '%Y-%m' } },
          value: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Room.aggregate([
      { $match: scope },
      { $group: { _id: '$capacity', value: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    ServiceRequest.aggregate([
      { $match: scope },
      { $group: { _id: '$category', value: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { ...scope, status: 'paid', paidAt: { $gte: month } } },
      { $group: { _id: '$property', value: { $sum: '$amountPaise' } } },
      {
        $lookup: {
          from: 'properties',
          localField: '_id',
          foreignField: '_id',
          as: 'property',
        },
      },
      {
        $project: {
          _id: { $ifNull: [{ $first: '$property.name' }, 'Property'] },
          value: 1,
        },
      },
    ]),
    Bed.aggregate([
      { $match: { ...scope, active: true } },
      {
        $lookup: {
          from: 'bookings',
          localField: '_id',
          foreignField: 'bed',
          pipeline: [
            {
              $match: {
                status: { $in: ['confirmed', 'checked_in'] },
                start: { $lte: now },
                end: { $gt: now },
              },
            },
            { $limit: 1 },
          ],
          as: 'stays',
        },
      },
      {
        $group: {
          _id: '$property',
          occupied: { $sum: { $size: '$stays' } },
          beds: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'properties',
          localField: '_id',
          foreignField: '_id',
          as: 'property',
        },
      },
      {
        $project: {
          _id: { $ifNull: [{ $first: '$property.name' }, 'Property'] },
          value: {
            $round: [
              { $multiply: [{ $divide: ['$occupied', '$beds'] }, 100] },
              1,
            ],
          },
        },
      },
    ]),
  ])
  const completeMonths = (rows) =>
    Array.from({ length: 6 }, (_, index) => {
      const key = addMonths(sixMonths, index).toISOString().slice(0, 7)
      return rows.find((row) => row._id === key) || { _id: key, value: 0 }
    })
  return {
    metrics: {
      totalProperties,
      totalRooms,
      totalBeds,
      occupiedBeds: occupied.length,
      vacantBeds: Math.max(0, totalBeds - occupied.length),
      occupancyPercent: totalBeds
        ? Math.round((100 * occupied.length) / totalBeds)
        : 0,
      monthlyRevenuePaise: paid[0]?.total || 0,
      pendingRentPaise: invoices[0]?.total || 0,
      activeResidents: residents.length,
      upcomingCheckIns: upcoming,
      pendingComplaints: complaints,
      newEnquiries: enquiries,
    },
    charts: {
      revenue: completeMonths(revenue),
      trends: completeMonths(trends),
      rooms,
      services,
      propertyRevenue,
      occupancy,
    },
  }
}
adminRouter.get(['/admin/dashboard', '/admin/analytics'], async (req, res) =>
  send(res, await analytics(req.user)),
)
