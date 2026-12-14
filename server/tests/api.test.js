import {
  afterAll,
  beforeAll,
  describe,
  expect,
  jest,
  test,
} from '@jest/globals'
import { createHmac, randomUUID } from 'node:crypto'
import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import supertest from 'supertest'
import { renderPage } from '../src/public-html.js'
import {
  Bed,
  Booking,
  BookingEmail,
  Notification,
  Payment,
  Property,
  Reservation,
  Room,
  User,
  WebhookEvent,
} from '../src/models.js'

const notify = jest.fn(async () => true)
jest.unstable_mockModule('../src/mail.js', () => ({
  notify,
  mailEnabled: true,
}))
const { createApp } = await import('../src/app.js')
const { addMonths, startOfDay } = await import('../src/inventory.js')
const { validSignature } = await import('../src/payments.js')

const uri = process.env.TEST_MONGODB_URI
const secret = randomUUID() + randomUUID()
process.env.JWT_ACCESS_SECRET = secret
process.env.JWT_REFRESH_SECRET = secret + 'refresh'
process.env.MOCK_PAYMENTS = 'true'
process.env.RAZORPAY_WEBHOOK_SECRET = secret + 'webhook'
process.env.BOOKING_ADMIN_EMAIL = 'same-as-sender'
process.env.SMTP_USER = 'operator@tests.example'
const prefix = '/api/v1'
const password = 'integration-demo-' + randomUUID()
const sign = (value, key = process.env.RAZORPAY_WEBHOOK_SECRET) =>
  createHmac('sha256', key).update(value).digest('hex')
const propertyPayload = {
  name: 'Test Courtyard',
  slug: 'test-courtyard',
  city: 'Pune',
  locality: 'Baner',
  description: 'Integration property.',
  type: 'coliving',
  gender: 'coed',
  occupancy: [1],
  stayTypes: ['short', 'long'],
  images: [],
  rentPaise: 1000000,
  depositPaise: 900000,
  amenities: ['Wi-Fi', 'Laundry'],
  coordinates: [18.5, 73.9],
  published: true,
}
const email = (name) => name + '@tests.example'
const addUser = (name, role) =>
  User.create({
    email: email(name),
    name,
    passwordHash: bcrypt.hashSync(password, 4),
    role,
    emailVerified: true,
  })
const day = (date) => date.toISOString().slice(0, 10)
const roomPayload = {
  number: 'A-101',
  capacity: 1,
  rentPaise: 1100000,
  depositPaise: 900000,
  feePaise: 10000,
  airConditioned: true,
}
const nextMonth = day(addMonths(startOfDay(), 1))
const nextYear = day(addMonths(startOfDay(), 12))

test('payment verification uses a constant-length HMAC and the exact input bytes', () => {
  const body = '{"amount":123}'
  expect(
    validSignature(body, sign(body), process.env.RAZORPAY_WEBHOOK_SECRET),
  ).toBe(true)
  expect(
    validSignature(body + ' ', sign(body), process.env.RAZORPAY_WEBHOOK_SECRET),
  ).toBe(false)
  expect(validSignature(body, 'abc', process.env.RAZORPAY_WEBHOOK_SECRET)).toBe(
    false,
  )
})
test('monthly bookings clamp month-end dates correctly', () => {
  expect(day(addMonths(new Date('2027-01-31T00:00:00Z'), 1))).toBe('2027-02-28')
  expect(day(addMonths(new Date('2028-01-31T00:00:00Z'), 1))).toBe('2028-02-29')
})
test('renders crawlable pages with the configured brand and escaped listing text', () => {
  const options = {
    template:
      '<html><head><title>Title</title><meta name="description" content="Description"></head><body><div id="root"></div></body></html>',
    site: 'https://staynest.example',
    brand: 'Nakshatra Stays',
  }
  const html = renderPage({
    ...options,
    path: '/properties/sample',
    property: {
      _id: 'test',
      name: 'The Olive & Oak',
      description: '<img src=x>',
      images: ['/images/olive.webp'],
      city: 'Pune',
      locality: 'Baner',
    },
  })
  expect(html).toContain('<h1>The Olive &amp; Oak</h1>')
  expect(html).toContain('&lt;img src=x&gt;')
  expect(html).toContain('https://staynest.example/properties/sample')
  expect(html).toContain('"@type":"LodgingBusiness"')
  expect(renderPage({ ...options, path: '/gallery' })).toContain(
    'Inside Nakshatra Stays.',
  )
  expect(renderPage({ ...options, path: '/privacy' })).toContain(
    'Read how Nakshatra Stays uses account and booking information.',
  )
})
const suite = uri ? describe : describe.skip
suite('MERN API with MongoDB replica set', () => {
  let api, admin, manager, first, second, property, room, bed
  const dbName = 'staynest_test_' + randomUUID().replaceAll('-', '')
  const post = (auth, path, values) =>
    auth.agent
      .post(prefix + path)
      .set('X-CSRF-Token', auth.csrf)
      .send(values)
  const patch = (auth, path, values) =>
    auth.agent
      .patch(prefix + path)
      .set('X-CSRF-Token', auth.csrf)
      .send(values)
  const login = async (name) => {
    const agent = supertest.agent(api)
    const result = await agent
      .post(prefix + '/auth/login')
      .send({ email: email(name), password })
      .expect(200)
    return {
      agent,
      csrf: result.body.data.csrfToken,
      user: result.body.data.user,
    }
  }
  const createBooking = (auth, start = nextMonth, extra = {}) =>
    post(auth, '/bookings', {
      property: property._id,
      room: room._id,
      bed: bed._id,
      start,
      months: 2,
      contactName: 'Test Resident',
      phone: '9876543210',
      ...extra,
    })
  beforeAll(async () => {
    await mongoose.connect(uri, { dbName, serverSelectionTimeoutMS: 7000 })
    const { setName } = await mongoose.connection.db
      .admin()
      .command({ hello: 1 })
    expect(setName).toBeTruthy()
    await Promise.all(
      Object.values(mongoose.models).map((model) => model.init()),
    )
    api = createApp()
    await Promise.all([
      addUser('admin', 'admin'),
      addUser('manager', 'manager'),
      addUser('first', 'customer'),
      addUser('second', 'customer'),
    ])
    ;[admin, manager, first, second] = await Promise.all(
      ['admin', 'manager', 'first', 'second'].map(login),
    )
    property = (await post(admin, '/properties', propertyPayload).expect(201))
      .body.data
    room = (
      await post(admin, '/rooms', {
        property: property._id,
        ...roomPayload,
      }).expect(201)
    ).body.data
    bed = await Bed.findOne({ room: room._id }).lean()
  }, 25000)
  afterAll(async () => {
    if (
      mongoose.connection.readyState === 1 &&
      mongoose.connection.name === dbName
    )
      await mongoose.connection.dropDatabase()
    await mongoose.disconnect()
  }, 15000)
  test('registers, logs in, refreshes sessions and rejects unauthorized requests', async () => {
    const anonymous = supertest.agent(api)
    await anonymous.get(prefix + '/auth/me').expect(401)
    await anonymous
      .post(prefix + '/auth/register')
      .send({
        name: 'Riya Resident',
        email: email('registered'),
        password: 'small',
      })
      .expect(422)
    let completeDelivery
    const delivery = new Promise((resolve) => {
      completeDelivery = resolve
    })
    notify.mockReturnValueOnce(delivery)
    const registrationRequest = anonymous
      .post(prefix + '/auth/register')
      .send({
        name: 'Riya Resident',
        email: email('registered'),
        password,
        role: 'admin',
      })
      .timeout({ deadline: 3500 })
      .expect(201)
    const registration = await Promise.resolve(registrationRequest).finally(
      () => completeDelivery(true),
    )
    expect(registration.body.data.verificationPending).toBe(true)
    expect(registration.body.data.user.role).toBe('customer')
    expect(
      registration.headers['set-cookie'].every((value) =>
        value.includes('HttpOnly'),
      ),
    ).toBe(true)
    await anonymous.get(prefix + '/auth/me').expect(200)
    await anonymous.post(prefix + '/auth/refresh').expect(200)
    await anonymous.post(prefix + '/auth/logout').expect(200)
    await anonymous.get(prefix + '/auth/me').expect(401)
    await anonymous
      .post(prefix + '/auth/login')
      .send({ email: email('registered'), password })
      .expect(200)
    await first.agent.get(prefix + '/admin/dashboard').expect(403)
    await first.agent
      .post(prefix + '/properties')
      .send(propertyPayload)
      .expect(403)
    await post(first, '/properties', propertyPayload).expect(403)
    await patch(manager, '/properties/' + property._id, {
      name: 'Outside scope',
    }).expect(403)
    await anonymous
      .post(prefix + '/auth/logout')
      .set('Origin', 'https://external.example')
      .expect(403)
  })
  test('creates an inventoried listing and filters by location, room rent and amenities', async () => {
    const found = await supertest(api)
      .get(prefix + '/properties')
      .query({
        city: 'pune',
        locality: 'baner',
        min: 11000,
        max: 11001,
        amenity: 'Laundry',
        ac: 'true',
        occupancy: 1,
      })
      .expect(200)
    expect(found.body.data.items).toHaveLength(1)
    expect(found.body.data.items[0]).toMatchObject({
      slug: property.slug,
      availableBeds: 1,
      rentPaise: roomPayload.rentPaise,
    })
    const absent = await supertest(api)
      .get(prefix + '/properties')
      .query({ amenity: 'Meals' })
      .expect(200)
    expect(absent.body.data.items).toHaveLength(0)
    await post(admin, '/properties', propertyPayload).expect(409)
    expect(await Property.countDocuments()).toBe(1)
    expect(await Room.countDocuments()).toBe(1)
  })
  test('allows just one overlapping hold and releases an expired reservation', async () => {
    const result = await Promise.all([
      createBooking(first),
      createBooking(second),
    ])
    expect(result.map((r) => r.status).sort()).toEqual([201, 409])
    const booking = result.find((r) => r.status === 201).body.data
    expect(booking.totalPaise).toBe(2010000)
    expect(await Reservation.countDocuments({ booking: booking._id })).toBe(1)
    const availability = () =>
      supertest(api)
        .get(prefix + '/rooms/' + room._id + '/availability')
        .query({ start: nextMonth })
        .expect(200)
    expect((await availability()).body.data.beds).toHaveLength(0)
    await Booking.updateOne(
      { _id: booking._id },
      { $set: { holdExpires: new Date(Date.now() - 1000) } },
    )
    expect((await availability()).body.data.beds).toHaveLength(1)
    await first.agent.get(prefix + '/bookings/my-bookings').expect(200)
    expect((await Booking.findById(booking._id)).status).toBe('expired')
  })
  test('settles a captured payment once, protects ownership, creates invoices and generates receipts', async () => {
    const created = (await createBooking(first, nextYear).expect(201)).body.data
    await second.agent.get(prefix + '/bookings/' + created._id).expect(404)
    await post(second, '/payments/create-order', {
      booking: created._id,
    }).expect(404)
    const order = (
      await post(first, '/payments/create-order', {
        booking: created._id,
        amount: 1,
      }).expect(201)
    ).body.data
    expect(order.amount).toBe(2010000)
    expect(order.mock).toBe(true)
    await post(first, '/payments/verify', {
      payment: order.id,
      razorpay_payment_id: 'pay_test',
      razorpay_order_id: order.orderId,
      razorpay_signature: 'a'.repeat(64),
    }).expect(422)
    await post(first, '/payments/verify', {
      payment: order.id,
      mock: true,
    }).expect(200)
    await post(first, '/payments/verify', {
      payment: order.id,
      mock: true,
    }).expect(200)
    const payment = await Payment.findById(order.id)
    const payload = JSON.stringify({
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: payment.providerPaymentId,
            order_id: payment.orderId,
            amount: payment.amountPaise,
            currency: 'INR',
            status: 'captured',
          },
        },
      },
    })
    const webhook = () =>
      supertest(api)
        .post(prefix + '/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('X-Razorpay-Event-Id', 'duplicated-event')
    await webhook()
      .set('X-Razorpay-Signature', '0'.repeat(64))
      .send(payload)
      .expect(401)
    await webhook()
      .set('X-Razorpay-Signature', sign(payload))
      .send(payload)
      .expect(200)
    await webhook()
      .set('X-Razorpay-Signature', sign(payload))
      .send(payload)
      .expect(200)
    expect(
      await WebhookEvent.countDocuments({ eventId: 'duplicated-event' }),
    ).toBe(1)
    expect(
      await Notification.countDocuments({
        user: first.user._id,
        title: 'Payment received',
      }),
    ).toBe(1)
    expect((await Booking.findById(created._id)).status).toBe('confirmed')
    const confirmations = await BookingEmail.find({
      booking: created._id,
    }).lean()
    expect(confirmations.map((mail) => mail.to).sort()).toEqual([
      email('first'),
      'operator@tests.example',
    ])
    expect(confirmations.every((mail) => mail.body.includes('2 months'))).toBe(
      true,
    )
    const paidMessages = await bookingMessages(created._id)
    expectBookingInvoice(
      paidMessages,
      email('first'),
      created._id,
      'Paid in full',
    )
    const history = (
      await first.agent.get(prefix + '/payments/history').expect(200)
    ).body.data
    expect(history.invoices).toHaveLength(1)
    await first.agent
      .get(prefix + '/payments/' + order.id + '/receipt')
      .expect('Content-Type', /application\/pdf/)
      .expect(200)
    await second.agent
      .get(prefix + '/payments/' + order.id + '/receipt')
      .expect(404)
  })
  test('logs resident requests and visits, calculates live metrics and exports management records', async () => {
    const service = await post(first, '/services', {
      category: 'maintenance',
      subject: 'Light bulb',
      description: 'Please replace a light bulb.',
    }).expect(201)
    expect(
      (await second.agent.get(prefix + '/services/my-requests').expect(200))
        .body.data.total,
    ).toBe(0)
    await patch(manager, '/services/' + service.body.data._id + '/status', {
      status: 'resolved',
    }).expect(403)
    await patch(admin, '/services/' + service.body.data._id + '/status', {
      status: 'in_progress',
      priority: 'high',
      note: 'Staff assigned',
    }).expect(200)
    const visit = (
      await post(second, '/visits', {
        property: property._id,
        name: 'Test Visitor',
        email: email('second'),
        phone: '9876543210',
        date: nextMonth,
        slot: '11:00',
        visitors: 2,
      }).expect(201)
    ).body.data.visit
    await patch(admin, '/visits/' + visit._id + '/status', {
      status: 'approved',
    }).expect(200)
    const slots = (
      await supertest(api)
        .get(prefix + '/visits/slots')
        .query({ property: property._id, date: nextMonth })
        .expect(200)
    ).body.data
    expect(slots).not.toContain('11:00')
    const metrics = (
      await admin.agent.get(prefix + '/admin/dashboard').expect(200)
    ).body.data.metrics
    expect(metrics).toMatchObject({
      totalProperties: 1,
      totalRooms: 1,
      totalBeds: 1,
      monthlyRevenuePaise: 2010000,
      pendingComplaints: 1,
    })
    await admin.agent
      .get(prefix + '/admin/bookings/export')
      .expect('Content-Type', /text\/csv/)
      .expect(200)
  })

  test('shows the selected stay and emails the signed-in guest and administrator on staff confirmation', async () => {
    const start = day(addMonths(startOfDay(), 6))
    await createBooking(second, start, { nights: 3 }).expect(422)
    const created = (
      await createBooking(second, start, {
        months: undefined,
        nights: 3,
        email: 'other@example.test',
      }).expect(201)
    ).body.data
    expect(created.months).toBeUndefined()
    const { body } = await patch(
      admin,
      '/admin/bookings/' + created._id + '/status',
      {
        status: 'confirmed',
      },
    ).expect(200)
    const end = day(new Date(Date.parse(start) + 3 * 86400000))
    expect(body.data).toMatchObject({
      nights: 3,
      status: 'confirmed',
      end: end + 'T00:00:00.000Z',
    })
    const customer = await second.agent
      .get(prefix + '/bookings/' + created._id)
      .expect(200)
    expect(customer.body.data).toMatchObject({ nights: 3, status: 'confirmed' })
    const staff = await admin.agent
      .get(prefix + '/admin/bookings?status=confirmed')
      .expect(200)
    expect(staff.body.data.items).toContainEqual(
      expect.objectContaining({
        _id: created._id,
        nights: 3,
        user: expect.objectContaining({ email: email('second') }),
      }),
    )

    const queued = await BookingEmail.find({ booking: created._id }).lean()
    expect(queued.map((mail) => mail.to).sort()).toEqual([
      'operator@tests.example',
      email('second'),
    ])
    expect(
      queued.every((mail) =>
        mail.body.includes('3 nights (' + start + ' to ' + end + ')'),
      ),
    ).toBe(true)
    const unpaidMessages = await bookingMessages(created._id)
    expectBookingInvoice(
      unpaidMessages,
      email('second'),
      created._id,
      'Payment due',
    )
  })
})

async function bookingMessages(bookingId) {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if (
      (await BookingEmail.countDocuments({
        booking: bookingId,
        sentAt: { $ne: null },
      })) === 2
    )
      break
    await new Promise((resolve) => setTimeout(resolve, 40))
  }
  expect(
    await BookingEmail.countDocuments({
      booking: bookingId,
      sentAt: { $ne: null },
    }),
  ).toBe(2)
  return notify.mock.calls.filter(
    ([, , body]) => body.includes(bookingId) && body.includes('is confirmed'),
  )
}

function expectBookingInvoice(messages, customer, bookingId, paymentStatus) {
  expect(messages).toHaveLength(2)
  const [, , body, attachments] = messages.find(([to]) => to === customer)
  expect(body).toContain('Payment status: ' + paymentStatus)
  expect(attachments).toHaveLength(1)
  expect(attachments[0]).toMatchObject({
    filename: 'booking-invoice-' + bookingId + '.pdf',
    contentType: 'application/pdf',
  })
  expect(attachments[0].content.subarray(0, 5).toString()).toBe('%PDF-')
  expect(
    messages.find(([to]) => to === 'operator@tests.example')[3],
  ).toBeUndefined()
}
