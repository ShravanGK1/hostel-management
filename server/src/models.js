import mongoose from 'mongoose'
const { Schema } = mongoose
const id = (ref, required = true) => ({
  type: Schema.Types.ObjectId,
  ref,
  required,
})
const text = (max = 200, required = true) => ({
  type: String,
  trim: true,
  maxlength: max,
  required,
})
const imageUrl = {
  ...text(700),
  match:
    /^(?:\/images\/[\w./-]+|https:\/\/res\.cloudinary\.com\/[\w,./%:-]+)$/i,
}
const enumOf = (values, defaultValue) => ({
  type: String,
  enum: values,
  default: defaultValue,
  required: true,
})
const paise = (required = true) => ({
  type: Number,
  min: 0,
  max: 100000000,
  validate: Number.isSafeInteger,
  required,
})
const date = (required = true) => ({ type: Date, required })
const int = (min, max, defaultValue) => ({
  type: Number,
  min,
  max,
  validate: Number.isInteger,
  default: defaultValue,
})
const model = (name, fields, indexes = []) => {
  const schema = new Schema(fields, { timestamps: true, strict: 'throw' })
  for (const [fields, options] of indexes) schema.index(fields, options)
  return mongoose.model(name, schema)
}
export const roles = ['customer', 'resident', 'admin', 'manager']
export const bookingStatuses = [
  'pending',
  'payment_pending',
  'confirmed',
  'checked_in',
  'checked_out',
  'cancelled',
  'rejected',
  'expired',
]
export const User = model(
  'User',
  {
    name: text(120),
    email: { ...text(254), lowercase: true },
    phone: text(30, false),
    passwordHash: { type: String, select: false, required: true },
    role: enumOf(roles, 'customer'),
    emailVerified: { type: Boolean, default: false },
    demo: Boolean,
    tokenVersion: { type: Number, default: 0 },
    assignedProperties: [id('Property', false)],
    verificationHash: { type: String, select: false },
    verificationExpires: Date,
    resetHash: { type: String, select: false },
    resetExpires: Date,
  },
  [
    [{ email: 1 }, { unique: true }],
    [{ resetHash: 1 }, { sparse: true }],
    [{ verificationHash: 1 }, { sparse: true }],
  ],
)
export const RefreshSession = model(
  'RefreshSession',
  { user: id('User'), tokenHash: text(64), expiresAt: date() },
  [
    [{ tokenHash: 1 }, { unique: true }],
    [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
    [{ user: 1 }, {}],
  ],
)
export const Property = model(
  'Property',
  {
    name: text(120),
    slug: { ...text(150), match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
    city: text(100),
    locality: text(100),
    description: text(5000),
    address: text(300, false),
    mapUrl: {
      ...text(600, false),
      match:
        /^https:\/\/(?:share\.google\/|maps\.app\.goo\.gl\/|(?:www\.)?google\.com\/maps\b)[^\s]*$/,
    },
    type: enumOf(['student', 'professional', 'coliving'], 'coliving'),
    gender: enumOf(['boys', 'girls', 'coed'], 'coed'),
    occupancy: [int(1, 3)],
    airConditioned: Boolean,
    attachedBathroom: Boolean,
    stayTypes: [enumOf(['short', 'long'])],
    rentPaise: paise(),
    depositPaise: paise(),
    feePaise: { ...paise(false), default: 0 },
    rating: { type: Number, min: 0, max: 5, default: 0 },
    featured: Boolean,
    images: [imageUrl],
    amenities: [text(100)],
    meals: text(1000, false),
    rules: [text(300)],
    policy: text(1500, false),
    nearby: [text(300)],
    coordinates: {
      type: [Number],
      validate: {
        validator: (value) =>
          !value.length ||
          (value.length === 2 &&
            Math.abs(value[0]) <= 90 &&
            Math.abs(value[1]) <= 180),
      },
    },
    published: { type: Boolean, default: false },
    archived: { type: Boolean, default: false },
    previewInventory: Boolean,
    demo: Boolean,
  },
  [
    [{ slug: 1 }, { unique: true }],
    [{ published: 1, archived: 1, city: 1, locality: 1, rentPaise: 1 }, {}],
    [{ published: 1, archived: 1, featured: -1, createdAt: -1 }, {}],
  ],
)
export const Room = model(
  'Room',
  {
    property: id('Property'),
    number: text(40),
    name: text(80, false),
    capacity: { ...int(1, 3), required: true },
    rentPaise: paise(),
    depositPaise: paise(),
    feePaise: { ...paise(false), default: 0 },
    airConditioned: Boolean,
    attachedBathroom: Boolean,
    mealsIncluded: Boolean,
    maintenance: { type: Boolean, default: false },
    demo: Boolean,
  },
  [
    [{ property: 1, number: 1 }, { unique: true }],
    [{ property: 1, maintenance: 1 }, {}],
  ],
)
export const Bed = model(
  'Bed',
  {
    property: id('Property'),
    room: id('Room'),
    number: text(40),
    active: { type: Boolean, default: true },
    revision: { type: Number, default: 0 },
    demo: Boolean,
  },
  [
    [{ room: 1, number: 1 }, { unique: true }],
    [{ property: 1, active: 1 }, {}],
  ],
)
export const Booking = model(
  'Booking',
  {
    user: id('User'),
    property: id('Property'),
    room: id('Room'),
    bed: id('Bed'),
    start: date(),
    end: date(),
    months: int(1, 24),
    nights: int(1, 29),
    status: enumOf(bookingStatuses, 'pending'),
    holdExpires: Date,
    contactName: text(120),
    phone: text(30),
    rentPaise: paise(),
    depositPaise: paise(),
    feePaise: paise(),
    totalPaise: paise(),
    history: [{ status: String, at: Date, by: id('User', false) }],
    demo: Boolean,
  },
  [
    [{ bed: 1, status: 1, start: 1, end: 1 }, {}],
    [{ user: 1, createdAt: -1 }, {}],
    [{ status: 1, holdExpires: 1 }, {}],
    [{ property: 1, createdAt: -1 }, {}],
  ],
)
export const Reservation = model(
  'Reservation',
  { booking: id('Booking'), bed: id('Bed'), expiresAt: date() },
  [
    [{ booking: 1 }, { unique: true }],
    [{ expiresAt: 1 }, { expireAfterSeconds: 0 }],
  ],
)
const bookingInvoice = new Schema(
  {
    branch: text(120),
    address: text(300, false),
    customer: text(120),
    room: text(120),
    bed: text(40),
    start: date(),
    end: date(),
    duration: text(40),
    rentPaise: paise(),
    depositPaise: paise(),
    feePaise: paise(),
    totalPaise: paise(),
  },
  { _id: false, strict: 'throw' },
)
export const BookingEmail = model(
  'BookingEmail',
  {
    booking: id('Booking'),
    to: text(254),
    subject: text(160),
    body: text(3000),
    invoice: bookingInvoice,
    attempts: int(0, 1000000, 0),
    nextAttempt: date(),
    sentAt: date(false),
  },
  [
    [{ booking: 1, to: 1 }, { unique: true }],
    [{ sentAt: 1, nextAttempt: 1 }, {}],
  ],
)
export const Payment = model(
  'Payment',
  {
    user: id('User'),
    property: id('Property'),
    booking: id('Booking', false),
    invoice: id('RentInvoice', false),
    amountPaise: paise(),
    currency: { type: String, default: 'INR' },
    status: enumOf(
      ['creating', 'pending', 'paid', 'failed', 'refund_pending', 'refunded'],
      'creating',
    ),
    orderId: text(150, false),
    providerPaymentId: text(150, false),
    refundId: text(150, false),
    paidAt: Date,
    demo: Boolean,
  },
  [
    [{ orderId: 1 }, { unique: true, sparse: true }],
    [{ providerPaymentId: 1 }, { unique: true, sparse: true }],
    [{ user: 1, createdAt: -1 }, {}],
    [
      { booking: 1 },
      {
        unique: true,
        partialFilterExpression: { booking: { $type: 'objectId' } },
      },
    ],
    [
      { invoice: 1 },
      {
        unique: true,
        partialFilterExpression: { invoice: { $type: 'objectId' } },
      },
    ],
  ],
)
export const RentInvoice = model(
  'RentInvoice',
  {
    user: id('User'),
    property: id('Property'),
    booking: id('Booking'),
    dueAt: date(),
    amountPaise: paise(),
    status: enumOf(['due', 'paid', 'void'], 'due'),
    demo: Boolean,
  },
  [
    [{ booking: 1, dueAt: 1 }, { unique: true }],
    [{ user: 1, status: 1, dueAt: 1 }, {}],
  ],
)
export const VisitRequest = model(
  'VisitRequest',
  {
    user: id('User', false),
    property: id('Property'),
    name: text(120),
    email: text(254),
    phone: text(30),
    date: date(),
    slot: text(30),
    visitors: { ...int(1, 8), required: true },
    requirements: text(1000, false),
    status: enumOf(
      ['pending', 'approved', 'rescheduled', 'rejected'],
      'pending',
    ),
    note: text(1000, false),
  },
  [
    [{ user: 1, createdAt: -1 }, {}],
    [
      { property: 1, date: 1, slot: 1 },
      {
        unique: true,
        partialFilterExpression: {
          status: { $in: ['approved', 'rescheduled'] },
        },
      },
    ],
  ],
)
export const ServiceRequest = model(
  'ServiceRequest',
  {
    user: id('User'),
    property: id('Property'),
    booking: id('Booking'),
    category: enumOf(
      [
        'maintenance',
        'housekeeping',
        'laundry',
        'room_change',
        'move_out',
        'management',
      ],
      'maintenance',
    ),
    subject: text(160),
    description: text(2000),
    status: enumOf(['open', 'in_progress', 'resolved', 'closed'], 'open'),
    priority: enumOf(['low', 'normal', 'high', 'urgent'], 'normal'),
    assignee: text(120, false),
    history: [
      { status: String, note: String, at: Date, by: id('User', false) },
    ],
    demo: Boolean,
  },
  [
    [{ user: 1, createdAt: -1 }, {}],
    [{ property: 1, status: 1 }, {}],
  ],
)
export const Review = model(
  'Review',
  {
    user: id('User'),
    property: id('Property'),
    booking: id('Booking'),
    rating: { ...int(1, 5), required: true },
    comment: text(2000),
    published: { type: Boolean, default: false },
    demo: Boolean,
  },
  [
    [{ booking: 1 }, { unique: true }],
    [{ property: 1, published: 1 }, {}],
  ],
)
export const Enquiry = model('Enquiry', {
  property: id('Property', false),
  name: text(120),
  email: text(254),
  phone: text(30, false),
  subject: text(160),
  message: text(2000),
  status: enumOf(['new', 'open', 'resolved'], 'new'),
})
export const Amenity = model(
  'Amenity',
  { name: text(100), description: text(1000) },
  [[{ name: 1 }, { unique: true }]],
)
export const Gallery = model('Gallery', {
  property: id('Property', false),
  title: text(160),
  url: imageUrl,
  category: text(100),
  published: { type: Boolean, default: true },
  demo: Boolean,
})
export const Notification = model(
  'Notification',
  {
    user: id('User'),
    title: text(160),
    message: text(1000),
    read: { type: Boolean, default: false },
  },
  [[{ user: 1, createdAt: -1 }, {}]],
)
export const Announcement = model('Announcement', {
  property: id('Property', false),
  title: text(160),
  body: text(3000),
  published: { type: Boolean, default: true },
  demo: Boolean,
})
export const Event = model('Event', {
  property: id('Property', false),
  title: text(160),
  body: text(3000),
  date: date(),
  published: { type: Boolean, default: true },
  demo: Boolean,
})
export const FAQ = model('FAQ', {
  property: id('Property', false),
  question: text(300),
  answer: text(2500),
  published: { type: Boolean, default: true },
  order: { type: Number, default: 0 },
})
export const AuditLog = model(
  'AuditLog',
  {
    actor: id('User'),
    action: text(120),
    resource: text(100),
    target: text(100, false),
  },
  [[{ actor: 1, createdAt: -1 }, {}]],
)
export const Setting = model(
  'Setting',
  { key: text(100), value: text(2000, false) },
  [[{ key: 1 }, { unique: true }]],
)
export const Testimonial = model('Testimonial', {
  name: text(120),
  quote: text(1000),
  published: { type: Boolean, default: true },
  demo: Boolean,
})
export const WebhookEvent = model(
  'WebhookEvent',
  { eventId: text(150), kind: text(100), processedAt: date() },
  [[{ eventId: 1 }, { unique: true }]],
)
