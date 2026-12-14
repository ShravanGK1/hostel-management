import { Router } from 'express'
import mongoose from 'mongoose'
import { staff } from './auth.js'
import { Bed, Booking, FAQ, Property, Review, Room } from './models.js'
import {
  audit,
  checkScope,
  ensure,
  id,
  paging,
  pattern,
  send,
  take,
} from './http.js'

export const publicProperties = { published: true, archived: false }
export const propertyFields = [
  'name',
  'slug',
  'city',
  'locality',
  'description',
  'address',
  'mapUrl',
  'type',
  'gender',
  'occupancy',
  'airConditioned',
  'attachedBathroom',
  'stayTypes',
  'rentPaise',
  'depositPaise',
  'feePaise',
  'featured',
  'images',
  'amenities',
  'meals',
  'rules',
  'policy',
  'nearby',
  'coordinates',
  'published',
  'previewInventory',
]
export const roomFields = [
  'number',
  'name',
  'capacity',
  'rentPaise',
  'depositPaise',
  'feePaise',
  'airConditioned',
  'attachedBathroom',
  'mealsIncluded',
  'maintenance',
]
export const day = 86400000
export const startOfDay = () =>
  new Date(
    new Date(Date.now() + 19800000).toISOString().slice(0, 10) +
      'T00:00:00.000Z',
  )
export function parseDate(value) {
  ensure(
    typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value),
    422,
    'Choose a valid date.',
  )
  const date = new Date(value + 'T00:00:00.000Z')
  ensure(
    !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value,
    422,
    'Choose a valid date.',
  )
  return date
}
export function addMonths(start, months) {
  const date = new Date(start)
  const dayOfMonth = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + months)
  const lastDay = new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0),
  ).getUTCDate()
  date.setUTCDate(Math.min(dayOfMonth, lastDay))
  return date
}
export const activeBookings = (start, end, now = new Date()) => ({
  start: { $lt: end },
  end: { $gt: start },
  $or: [
    { status: { $in: ['confirmed', 'checked_in'] } },
    {
      status: { $in: ['pending', 'payment_pending'] },
      holdExpires: { $gt: now },
    },
  ],
})
export const inventoryRouter = Router()
function searchDates(query) {
  const start = query.moveIn ? parseDate(query.moveIn) : startOfDay()
  return [start, addMonths(start, 1)]
}
function numeric(value) {
  const number = Number(value)
  ensure(
    Number.isFinite(number) && number >= 0 && number <= 1000000,
    422,
    'Enter a valid rent range.',
  )
  return Math.round(number * 100)
}
async function propertyList(query) {
  const filters = { ...publicProperties }
  const roomFilters = {}
  for (const key of ['type', 'gender'])
    if (typeof query[key] === 'string') filters[key] = query[key]
  for (const key of ['city', 'locality'])
    if (typeof query[key] === 'string')
      filters[key] = new RegExp(
        '^' + pattern(query[key].slice(0, 100)) + '$',
        'i',
      )
  if (typeof query.q === 'string' && query.q.trim())
    filters.name = new RegExp(pattern(query.q.trim().slice(0, 100)), 'i')
  if (query.stay) filters.stayTypes = String(query.stay)
  if (query.occupancy === 'shared') roomFilters.capacity = { $gte: 2 }
  else if (['1', '2', '3'].includes(query.occupancy))
    roomFilters.capacity = Number(query.occupancy)
  if (query.ac === 'true' || query.ac === 'false')
    roomFilters.airConditioned = query.ac === 'true'
  if (query.bathroom === 'true') roomFilters.attachedBathroom = true
  if (query.min !== undefined || query.max !== undefined) {
    roomFilters.rentPaise = {}
    if (query.min !== undefined) roomFilters.rentPaise.$gte = numeric(query.min)
    if (query.max !== undefined) roomFilters.rentPaise.$lte = numeric(query.max)
  }
  if (query.amenity)
    filters.amenities = {
      $all: [query.amenity]
        .flat()
        .filter((item) => typeof item === 'string')
        .slice(0, 20),
    }
  if (query.featured) filters.featured = true
  const [start, end] = searchDates(query)
  const { page, limit, skip } = paging(query, 24)
  const sort = {
    price_asc: { rentPaise: 1 },
    price_desc: { rentPaise: -1 },
    rating: { rating: -1 },
    recent: { createdAt: -1 },
    availability: { availableBeds: -1 },
  }[query.sort] || { featured: -1, createdAt: 1 }
  const [result] = await Property.aggregate([
    { $match: filters },
    {
      $lookup: {
        from: 'rooms',
        localField: '_id',
        foreignField: 'property',
        pipeline: [
          { $match: { maintenance: false, ...roomFilters } },
          { $project: { capacity: 1, rentPaise: 1 } },
        ],
        as: 'matchingRooms',
      },
    },
    ...(Object.keys(roomFilters).length
      ? [{ $match: { 'matchingRooms.0': { $exists: true } } }]
      : []),
    {
      $lookup: {
        from: 'beds',
        localField: 'matchingRooms._id',
        foreignField: 'room',
        pipeline: [
          { $match: { active: true } },
          {
            $lookup: {
              from: 'bookings',
              localField: '_id',
              foreignField: 'bed',
              pipeline: [{ $match: activeBookings(start, end) }, { $limit: 1 }],
              as: 'busy',
            },
          },
          { $match: { busy: { $size: 0 } } },
          { $count: 'count' },
        ],
        as: 'available',
      },
    },
    {
      $set: {
        availableBeds: { $ifNull: [{ $first: '$available.count' }, 0] },
        rentPaise: {
          $ifNull: [{ $min: '$matchingRooms.rentPaise' }, '$rentPaise'],
        },
        occupancy: {
          $cond: [
            { $gt: [{ $size: '$matchingRooms' }, 0] },
            { $setUnion: ['$matchingRooms.capacity', []] },
            '$occupancy',
          ],
        },
      },
    },
    ...(query.available === 'true' || query.moveIn
      ? [{ $match: { availableBeds: { $gt: 0 } } }]
      : []),
    { $project: { available: 0, matchingRooms: 0 } },
    { $sort: { ...sort, _id: 1 } },
    {
      $facet: {
        items: [{ $skip: skip }, { $limit: limit }],
        count: [{ $count: 'total' }],
      },
    },
  ])
  const total = result.count[0]?.total || 0
  return {
    items: result.items,
    total,
    page,
    pages: Math.max(1, Math.ceil(total / limit)),
  }
}
async function roomBeds(room, start, end) {
  if (room.maintenance) return []
  const beds = await Bed.find({ room: room._id, active: true })
    .select('number')
    .sort({ number: 1 })
    .lean()
  const busy = await Booking.distinct('bed', {
    bed: { $in: beds.map((bed) => bed._id) },
    ...activeBookings(start, end),
  })
  const unavailable = new Set(busy.map(String))
  return beds.filter((bed) => !unavailable.has(String(bed._id)))
}
inventoryRouter.get('/properties', async (req, res) =>
  send(res, await propertyList({ ...req.query, limit: req.query.limit || 9 })),
)
inventoryRouter.get('/properties/featured', async (req, res) =>
  send(res, (await propertyList({ featured: true, limit: 6 })).items),
)
inventoryRouter.get('/properties/:id/rooms', async (req, res) => {
  const property = ensure(
    await Property.findOne({ _id: id(req.params.id), ...publicProperties }),
    404,
    'Property not found.',
  )
  const rooms = await Room.find({ property: property._id, maintenance: false })
    .sort({ capacity: 1, number: 1 })
    .limit(100)
    .lean()
  const [start, end] = searchDates(req.query)
  const ids = rooms.map((room) => room._id)
  const busy = await Booking.distinct('bed', {
    property: property._id,
    room: { $in: ids },
    ...activeBookings(start, end),
  })
  const counts = await Bed.aggregate([
    { $match: { room: { $in: ids }, active: true, _id: { $nin: busy } } },
    { $group: { _id: '$room', count: { $sum: 1 } } },
  ])
  const available = new Map(
    counts.map(({ _id, count }) => [String(_id), count]),
  )
  send(
    res,
    rooms.map((room) => ({
      ...room,
      availableBeds: available.get(String(room._id)) || 0,
      stayTypes: property.stayTypes,
      previewInventory: property.previewInventory,
    })),
  )
})
inventoryRouter.get('/properties/:slug', async (req, res) => {
  const property = ensure(
    await Property.findOne({
      slug: req.params.slug,
      ...publicProperties,
    }).lean(),
    404,
    'Property not found.',
  )
  const rooms = await Room.find({
    property: property._id,
    maintenance: false,
  }).lean()
  const [start, end] = searchDates(req.query)
  const [reviews, faqs, similar, counts] = await Promise.all([
    Review.find({ property: property._id, published: true })
      .select('comment rating demo createdAt')
      .limit(30)
      .sort({ createdAt: -1 })
      .lean(),
    FAQ.find({
      published: true,
      $or: [{ property: property._id }, { property: { $exists: false } }],
    })
      .sort({ order: 1 })
      .limit(30)
      .lean(),
    propertyList({ city: property.city, type: property.type, limit: 4 }),
    Promise.all(rooms.map((room) => roomBeds(room, start, end))),
  ])
  send(res, {
    property: {
      ...property,
      availableBeds: counts.reduce((sum, beds) => sum + beds.length, 0),
    },
    reviews,
    faqs,
    similar: similar.items
      .filter((item) => item.slug !== property.slug)
      .slice(0, 3),
  })
})
inventoryRouter.get('/rooms/:id/availability', async (req, res) => {
  const room = ensure(
    await Room.findById(id(req.params.id)).lean(),
    404,
    'Room not found.',
  )
  ensure(
    await Property.exists({ _id: room.property, ...publicProperties }),
    404,
    'Room not found.',
  )
  const start = req.query.start ? parseDate(req.query.start) : startOfDay()
  const end = req.query.end ? parseDate(req.query.end) : addMonths(start, 1)
  ensure(
    start >= startOfDay() && end > start && end <= addMonths(start, 24),
    422,
    'Choose dates between today and 24 months from your move-in.',
  )
  send(res, { room: room._id, beds: await roomBeds(room, start, end) })
})
inventoryRouter.post('/properties', ...staff, async (req, res) => {
  ensure(
    req.user.role === 'admin',
    403,
    'Only administrators can add a property.',
  )
  const property = await Property.create(take(req.body, propertyFields))
  await audit(req.user, 'create', 'property', property._id)
  send(res, property, 201)
})
inventoryRouter.patch('/properties/:id', ...staff, async (req, res) => {
  const target = id(req.params.id)
  checkScope(req.user, target)
  const property = ensure(
    await Property.findByIdAndUpdate(
      target,
      { $set: take(req.body, propertyFields) },
      { new: true, runValidators: true },
    ),
    404,
    'Property not found.',
  )
  await audit(req.user, 'update', 'property', target)
  send(res, property)
})
inventoryRouter.delete('/properties/:id', ...staff, async (req, res) => {
  const target = id(req.params.id)
  checkScope(req.user, target)
  const property = ensure(
    await Property.findByIdAndUpdate(
      target,
      { $set: { archived: true, published: false } },
      { new: true },
    ),
    404,
    'Property not found.',
  )
  await audit(req.user, 'archive', 'property', target)
  send(res, property)
})
inventoryRouter.post('/rooms', ...staff, async (req, res) => {
  const property = id(req.body.property)
  checkScope(req.user, property)
  ensure(
    await Property.exists({ _id: property, archived: false }),
    404,
    'Property not found.',
  )
  const room = await mongoose.connection.transaction(async (session) => {
    const [created] = await Room.create(
      [{ ...take(req.body, roomFields), property }],
      { session },
    )
    await Bed.insertMany(
      Array.from({ length: created.capacity }, (_, index) => ({
        property,
        room: created._id,
        number: String(index + 1),
      })),
      { session },
    )
    await audit(req.user, 'create', 'room', created._id, session)
    return created
  })
  send(res, room, 201)
})
inventoryRouter.patch('/rooms/:id', ...staff, async (req, res) => {
  const target = id(req.params.id)
  const room = await mongoose.connection.transaction(async (session) => {
    const current = ensure(
      await Room.findById(target).session(session),
      404,
      'Room not found.',
    )
    checkScope(req.user, current.property)
    const changes = take(req.body, roomFields)
    const previousCapacity = current.capacity
    current.set(changes)
    await current.save({ session })
    for (
      let index = 1;
      index <= Math.max(previousCapacity, current.capacity);
      index++
    ) {
      const filter = { room: target, number: String(index) }
      let bed = await Bed.findOne(filter).session(session)
      if (!bed && index <= current.capacity) {
        await Bed.create([{ ...filter, property: current.property }], {
          session,
        })
        continue
      }
      if (!bed) continue
      bed.revision += 1
      if (index > current.capacity) {
        ensure(
          !(await Booking.exists({
            bed: bed._id,
            ...activeBookings(startOfDay(), addMonths(startOfDay(), 120)),
          }).session(session)),
          409,
          'A bed with an active booking cannot be removed.',
        )
        bed.active = false
      } else if (index > previousCapacity) bed.active = true
      await bed.save({ session })
    }
    await audit(req.user, 'update', 'room', target, session)
    return current
  })
  send(res, room)
})
inventoryRouter.patch('/beds/:id', ...staff, async (req, res) => {
  ensure(
    typeof req.body.active === 'boolean',
    422,
    'Set the bed availability to active or inactive.',
  )
  const target = id(req.params.id)
  const bed = await mongoose.connection.transaction(async (session) => {
    const current = ensure(
      await Bed.findByIdAndUpdate(
        target,
        { $inc: { revision: 1 } },
        { session, new: true },
      ),
      404,
      'Bed not found.',
    )
    checkScope(req.user, current.property)
    if (!req.body.active)
      ensure(
        !(await Booking.exists({
          bed: target,
          ...activeBookings(startOfDay(), addMonths(startOfDay(), 120)),
        }).session(session)),
        409,
        'A bed with an active booking cannot be blocked.',
      )
    current.active = req.body.active
    await current.save({ session })
    await audit(req.user, 'update', 'bed', target, session)
    return current
  })
  send(res, bed)
})
