import { Router } from 'express'
import { body } from 'express-validator'
import { authenticated, phoneRule, staff } from './auth.js'
import {
  Announcement,
  Booking,
  Enquiry,
  Event,
  Notification,
  Property,
  RentInvoice,
  Review,
  ServiceRequest,
  User,
  VisitRequest,
} from './models.js'
import { parseDate, publicProperties, startOfDay } from './inventory.js'
import {
  audit,
  checkScope,
  ensure,
  id,
  list,
  send,
  take,
  validate,
} from './http.js'
import { notify } from './mail.js'
export const residentRouter = Router()
export const slots = [
  '10:00',
  '11:00',
  '12:00',
  '14:00',
  '15:00',
  '16:00',
  '17:00',
]
const nameRules = body('name')
  .isString()
  .bail()
  .trim()
  .isLength({ min: 2, max: 120 })
  .withMessage('Enter your full name.')
const emailRules = body('email')
  .isEmail()
  .bail()
  .trim()
  .toLowerCase()
  .withMessage('Enter a valid email address.')
const living = { status: { $in: ['confirmed', 'checked_in'] } }
const portalBooking = (user, select = 'property room bed start end status') =>
  Booking.findOne({ user, ...living })
    .sort({ start: 1 })
    .select(select)
    .populate('property', 'name slug locality')
    .populate('room', 'number capacity')
    .populate('bed', 'number')
    .lean()
residentRouter.get('/visits/slots', async (req, res) => {
  const property = id(req.query.property)
  const date = parseDate(req.query.date)
  ensure(
    await Property.exists({ _id: property, ...publicProperties }),
    404,
    'Property not found.',
  )
  ensure(date >= startOfDay(), 422, 'Choose a visit date from today onwards.')
  const taken = await VisitRequest.distinct('slot', {
    property,
    date,
    status: { $in: ['approved', 'rescheduled'] },
  })
  send(
    res,
    slots.filter((slot) => !taken.includes(slot)),
  )
})
residentRouter.post(
  '/visits',
  nameRules,
  emailRules,
  phoneRule('phone'),
  validate,
  async (req, res) => {
    const property = ensure(
      await Property.findOne({
        _id: id(req.body.property),
        ...publicProperties,
      }).select('name'),
      404,
      'Property not found.',
    )
    const date = parseDate(req.body.date)
    ensure(
      date >= startOfDay() && slots.includes(req.body.slot),
      422,
      'Choose an upcoming date and available time slot.',
    )
    ensure(
      !(await VisitRequest.exists({
        property: property._id,
        date,
        slot: req.body.slot,
        status: { $in: ['approved', 'rescheduled'] },
      })),
      409,
      'That time slot has already been taken.',
    )
    const visit = await VisitRequest.create({
      ...take(req.body, [
        'name',
        'email',
        'phone',
        'slot',
        'visitors',
        'requirements',
      ]),
      property: property._id,
      date,
      user: req.user?._id,
    })
    const emailSent = await notify(
      visit.email,
      'Visit request received',
      'Your visit request for ' +
        property.name +
        ' is pending approval. Reference: ' +
        visit._id,
    )
    send(res, { visit, emailSent }, 201)
  },
)
residentRouter.get('/visits/my-visits', authenticated, async (req, res) =>
  send(
    res,
    await list(
      VisitRequest,
      {
        $or: [
          { user: req.user._id },
          ...(req.user.emailVerified
            ? [{ user: { $exists: false }, email: req.user.email }]
            : []),
        ],
      },
      req.query,
      { populate: { path: 'property', select: 'name' } },
    ),
  ),
)
residentRouter.patch('/visits/:id/status', ...staff, async (req, res) => {
  const visit = ensure(
    await VisitRequest.findById(id(req.params.id)),
    404,
    'Visit request not found.',
  )
  checkScope(req.user, visit.property)
  ensure(
    ['approved', 'rescheduled', 'rejected'].includes(req.body.status),
    422,
    'Choose a valid visit status.',
  )
  visit.status = req.body.status
  if (req.body.date) visit.date = parseDate(req.body.date)
  if (req.body.slot) visit.slot = req.body.slot
  if (req.body.note !== undefined) visit.note = req.body.note
  ensure(
    visit.status === 'rejected' ||
      (visit.date >= startOfDay() && slots.includes(visit.slot)),
    422,
    'Choose an upcoming date and valid slot.',
  )
  await visit.save()
  await audit(req.user, 'status:' + visit.status, 'visit', visit._id)
  void notify(
    visit.email,
    'Visit ' + visit.status,
    'Your visit is ' +
      visit.status +
      ' for ' +
      visit.date.toISOString().slice(0, 10) +
      ' at ' +
      visit.slot +
      '. ' +
      (visit.note || ''),
  )
  send(res, visit)
})
residentRouter.post(
  '/enquiries',
  nameRules,
  emailRules,
  body('subject')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 2, max: 160 })
    .withMessage('Enter an enquiry subject.'),
  body('message')
    .isString()
    .bail()
    .trim()
    .isLength({ min: 5, max: 2000 })
    .withMessage('Enter at least five characters.'),
  validate,
  async (req, res) => {
    const enquiry = await Enquiry.create({
      ...take(req.body, ['name', 'email', 'phone', 'subject', 'message']),
      ...(req.body.property ? { property: id(req.body.property) } : {}),
    })
    send(res, { reference: enquiry._id }, 201)
  },
)
residentRouter.get('/dashboard', authenticated, async (req, res) => {
  const user = req.user._id
  const booking = await portalBooking(user)
  const property = booking?.property?._id
  const content = {
    published: true,
    $or: [
      { property: { $exists: false } },
      ...(property ? [{ property }] : []),
    ],
  }
  const [invoice, services, notifications, announcements, events] =
    await Promise.all([
      RentInvoice.findOne({ user, status: 'due' }).sort({ dueAt: 1 }).lean(),
      ServiceRequest.countDocuments({
        user,
        status: { $in: ['open', 'in_progress'] },
      }),
      Notification.find({ user }).sort({ createdAt: -1 }).limit(8).lean(),
      Announcement.find(content).sort({ createdAt: -1 }).limit(8).lean(),
      Event.find({ ...content, date: { $gte: startOfDay() } })
        .sort({ date: 1 })
        .limit(8)
        .lean(),
    ])
  send(res, {
    booking,
    invoice,
    services,
    notifications,
    announcements,
    events,
  })
})
residentRouter.get('/notifications', authenticated, async (req, res) =>
  send(res, await list(Notification, { user: req.user._id }, req.query)),
)
residentRouter.patch(
  '/notifications/:id/read',
  authenticated,
  async (req, res) => {
    const notification = ensure(
      await Notification.findOneAndUpdate(
        { _id: id(req.params.id), user: req.user._id },
        { $set: { read: true } },
        { new: true },
      ),
      404,
      'Notification not found.',
    )
    send(res, notification)
  },
)
residentRouter.get(
  ['/announcements', '/events'],
  authenticated,
  async (req, res) => {
    const booking = await portalBooking(req.user._id)
    const property = booking?.property?._id
    send(
      res,
      await list(
        req.path === '/events' ? Event : Announcement,
        {
          published: true,
          $or: [
            { property: { $exists: false } },
            ...(property ? [{ property }] : []),
          ],
        },
        req.query,
      ),
    )
  },
)
residentRouter.post('/services', authenticated, async (req, res) => {
  const booking = ensure(
    await portalBooking(req.user._id),
    409,
    'You need an active booking to open a service request.',
  )
  const service = await ServiceRequest.create({
    ...take(req.body, ['category', 'subject', 'description']),
    user: req.user._id,
    booking: booking._id,
    property: booking.property._id,
    history: [{ status: 'open', at: new Date(), by: req.user._id }],
  })
  send(res, service, 201)
})
residentRouter.get('/services/my-requests', authenticated, async (req, res) =>
  send(
    res,
    await list(ServiceRequest, { user: req.user._id }, req.query, {
      populate: { path: 'property', select: 'name' },
    }),
  ),
)
residentRouter.patch('/services/:id/status', ...staff, async (req, res) => {
  const item = ensure(
    await ServiceRequest.findById(id(req.params.id)),
    404,
    'Service request not found.',
  )
  checkScope(req.user, item.property)
  const fields = take(req.body, ['status', 'priority', 'assignee'])
  item.set(fields)
  const note =
    typeof req.body.note === 'string' ? req.body.note.slice(0, 1000) : undefined
  item.history.push({
    status: item.status,
    note,
    at: new Date(),
    by: req.user._id,
  })
  await item.save()
  await audit(req.user, 'status:' + item.status, 'service', item._id)
  await Notification.create({
    user: item.user,
    title: 'Service request updated',
    message: item.subject + ' is now ' + item.status.replaceAll('_', ' ') + '.',
  })
  send(res, item)
})
residentRouter.post('/reviews', authenticated, async (req, res) => {
  const booking = ensure(
    await Booking.findOne({
      _id: id(req.body.booking),
      user: req.user._id,
      status: { $in: ['checked_in', 'checked_out'] },
    }),
    404,
    'An eligible stay was not found.',
  )
  const review = await Review.create({
    booking: booking._id,
    user: req.user._id,
    property: booking.property,
    ...take(req.body, ['rating', 'comment']),
  })
  send(res, review, 201)
})
residentRouter.get('/properties/:slug/reviews', async (req, res) => {
  const property = ensure(
    await Property.findOne({
      slug: req.params.slug,
      ...publicProperties,
    }).select('_id'),
    404,
    'Property not found.',
  )
  send(
    res,
    await Review.find({ property: property._id, published: true })
      .select('rating comment demo createdAt')
      .sort({ createdAt: -1 })
      .limit(30)
      .lean(),
  )
})
residentRouter.patch('/admin/residents/:id', ...staff, async (req, res) => {
  ensure(
    req.user.role === 'admin',
    403,
    'Only administrators can change assignments and roles.',
  )
  const role = String(req.body.role || '')
  ensure(
    ['customer', 'resident', 'manager'].includes(role),
    422,
    'Choose a resident, customer or property manager role.',
  )
  ensure(
    !req.body.assignedProperties ||
      (Array.isArray(req.body.assignedProperties) &&
        req.body.assignedProperties.length <= 100),
    422,
    'Provide a valid property assignment list.',
  )
  const assignedProperties = (req.body.assignedProperties || []).map(id)
  ensure(
    assignedProperties.length ===
      (await Property.countDocuments({
        _id: { $in: assignedProperties },
        archived: false,
      })),
    422,
    'Choose existing properties without duplicates.',
  )
  const user = ensure(
    await User.findOneAndUpdate(
      { _id: id(req.params.id), role: { $ne: 'admin' } },
      { $set: { role, assignedProperties } },
      { new: true, runValidators: true },
    ).select('name email phone role assignedProperties'),
    404,
    'Account not found.',
  )
  await audit(req.user, 'update', 'resident', user._id)
  send(res, user)
})
