import mongoose from 'mongoose'
import bcrypt from 'bcrypt'
import { env, production } from './config.js'
import { catalog, faqs, amenities } from '../../client/src/catalog.js'
import { syncBranches } from './branches.js'
import { addMonths, startOfDay } from './inventory.js'
import {
  Amenity,
  Announcement,
  Bed,
  Booking,
  Event,
  FAQ,
  Payment,
  Property,
  RentInvoice,
  Review,
  Room,
  ServiceRequest,
  Testimonial,
  User,
} from './models.js'

if (production)
  throw Error('Demo seeding is restricted to development databases.')
if (!env.MONGODB_URI) throw Error('Configure MONGODB_URI before seeding.')
const roles = [
  ['admin', 'SEED_ADMIN_PASSWORD'],
  ['manager', 'SEED_MANAGER_PASSWORD'],
  ['resident', 'SEED_RESIDENT_PASSWORD'],
  ['customer', 'SEED_CUSTOMER_PASSWORD'],
]
for (const [, key] of roles)
  if ((env[key] || '').length < 10 || Buffer.byteLength(env[key]) > 72)
    throw Error(key + ' needs 10–72 bytes.')
await mongoose.connect(env.MONGODB_URI)
const sync = (Model, filter, doc) =>
  Model.findOneAndUpdate(
    filter,
    { $set: doc },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true },
  )
try {
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
  const accounts = {}
  for (const [role, key] of roles) {
    const email =
      role === 'admin'
        ? (env.SEED_ADMIN_EMAIL || 'admin@staynest.example').toLowerCase()
        : role + '@staynest.example'
    const existing = await User.findOne({ email })
    if (existing && !existing.demo)
      throw Error('A seed email already belongs to a real account.')
    accounts[role] = await sync(
      User,
      { email },
      {
        name: 'Demo ' + role,
        passwordHash: await bcrypt.hash(env[key], 12),
        role,
        emailVerified: true,
        demo: true,
      },
    )
  }
  const propertyRooms = []
  for (const [index, item] of catalog.entries()) {
    const {
      name,
      slug,
      city,
      locality,
      description,
      type,
      gender,
      occupancy,
      airConditioned,
      attachedBathroom,
      stayTypes,
      rentPaise,
      depositPaise,
      rating,
      featured,
      images,
      amenities,
      meals,
      rules,
      policy,
      nearby,
      coordinates,
    } = item
    const existing = await Property.findOne({ slug })
    if (existing && !existing.demo)
      throw Error('A seeded property slug already belongs to a real property.')
    const property = await sync(
      Property,
      { slug },
      {
        name,
        city,
        locality,
        description,
        type,
        gender,
        occupancy,
        airConditioned,
        attachedBathroom,
        stayTypes,
        rentPaise,
        depositPaise,
        rating,
        featured,
        images,
        amenities,
        meals,
        rules,
        policy,
        nearby,
        coordinates,
        feePaise: 0,
        published: true,
        archived: false,
        demo: true,
      },
    )
    const rooms = []
    for (let n = 0; n < 4; n++) {
      const capacity = occupancy[n % occupancy.length]
      const room = await sync(
        Room,
        { property: property._id, number: String(101 + n) },
        {
          capacity,
          rentPaise: rentPaise + n * 25000,
          depositPaise,
          airConditioned,
          attachedBathroom,
          maintenance: false,
          demo: true,
        },
      )
      const beds = []
      for (let k = 1; k <= capacity; k++)
        beds.push(
          await sync(
            Bed,
            { property: property._id, room: room._id, number: String(k) },
            { active: true, demo: true },
          ),
        )
      rooms.push({ room, beds })
    }
    propertyRooms.push({ index, property, rooms })
  }
  accounts.manager.assignedProperties = propertyRooms
    .slice(0, 3)
    .map((item) => item.property._id)
  await accounts.manager.save()
  const names = [
    'Aditi Rao',
    'Neel Kapoor',
    'Meera Das',
    'Rohan Patil',
    'Isha Shah',
    'Kunal Joshi',
    'Aarav Menon',
    'Riya Kale',
    'Dev Gupta',
    'Anaya Bose',
    'Vikram Sethi',
    'Diya Desai',
    'Arjun Kulkarni',
    'Nisha Rao',
    'Kabir More',
    'Sana Khan',
    'Pranav Sen',
    'Zoya Naik',
    'Anika Singh',
  ]
  const passwordHash = await bcrypt.hash(env.SEED_RESIDENT_PASSWORD, 12)
  const residents = [accounts.resident]
  for (const [index, name] of names.entries())
    residents.push(
      await sync(
        User,
        { email: 'resident' + (index + 1) + '@staynest.example', demo: true },
        {
          name,
          passwordHash,
          role: 'resident',
          emailVerified: true,
          demo: true,
        },
      ),
    )
  const today = startOfDay()
  const start = new Date(
    Math.max(
      Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1),
      today.valueOf() - 3 * 86400000,
    ),
  )
  for (const [i, user] of residents.entries()) {
    const { property, rooms } = propertyRooms[i % propertyRooms.length]
    const { room, beds } = rooms[Math.floor(i / propertyRooms.length)]
    const booking = await sync(
      Booking,
      { user: user._id, demo: true },
      {
        property: property._id,
        room: room._id,
        bed: beds[0]._id,
        start,
        end: addMonths(start, 4),
        months: 4,
        status: 'checked_in',
        contactName: user.name,
        phone: '0000000000',
        rentPaise: room.rentPaise,
        depositPaise: room.depositPaise,
        feePaise: 0,
        totalPaise: room.rentPaise + room.depositPaise,
      },
    )
    await sync(
      Payment,
      { booking: booking._id },
      {
        user: user._id,
        property: property._id,
        amountPaise: booking.totalPaise,
        status: 'paid',
        paidAt: start,
        demo: true,
      },
    )
    for (let month = 1; month <= 3; month++)
      await sync(
        RentInvoice,
        { booking: booking._id, dueAt: addMonths(start, month) },
        {
          user: user._id,
          property: property._id,
          amountPaise: room.rentPaise,
          status: 'due',
          demo: true,
        },
      )
    if (i < 6) {
      await sync(
        ServiceRequest,
        { user: user._id, subject: 'Demo: desk lamp needs checking' },
        {
          booking: booking._id,
          property: property._id,
          category: 'maintenance',
          description: 'Demonstration request for a replacement reading lamp.',
          status: 'open',
          demo: true,
        },
      )
      await sync(
        Review,
        { booking: booking._id },
        {
          user: user._id,
          property: property._id,
          rating: 5 - (i % 2),
          comment:
            'Demonstration review: The common area was a quiet place to work and the move-in was easy.',
          published: true,
          demo: true,
        },
      )
    }
  }
  for (const [name, description] of amenities)
    await sync(Amenity, { name }, { description })
  for (const [order, faq] of faqs.entries())
    await sync(
      FAQ,
      { question: faq.question },
      { ...faq, order, published: true },
    )
  await syncBranches()
  await sync(
    Announcement,
    { title: 'Demo: Welcome to your resident portal', demo: true },
    {
      body: 'Open My Bookings to view your stay or Services to request support.',
      published: true,
    },
  )
  await sync(
    Event,
    { title: 'Demo: Sunday coffee in the lounge', demo: true },
    {
      body: 'An example resident community event.',
      date: addMonths(today, 1),
      published: true,
    },
  )
  for (const [name, quote] of [
    [
      'Aditi R.',
      'Having a desk and a furnished room ready on day one made moving to Pune much easier.',
    ],
    [
      'Neel K.',
      'I liked being able to walk through the room and check the commute before deciding.',
    ],
    ['Meera D.', 'The lounge gives me somewhere to unwind after work.'],
  ])
    await sync(Testimonial, { name, demo: true }, { quote, published: true })
  console.log(
    'Seeded 12 fictional properties, 20 demo residents, four role accounts and related inventory.',
  )
} finally {
  await mongoose.disconnect()
}
