import mongoose from 'mongoose'
import {
  branchCatalog,
  catalog,
  gallery,
  roomRates,
} from '../../client/src/catalog.js'
import { env, production } from './config.js'
import { take } from './http.js'
import { propertyFields } from './inventory.js'
import { Bed, Gallery, Property, Room } from './models.js'

export async function syncBranches() {
  await mongoose.connection.transaction(async (session) => {
    for (const branch of branchCatalog) {
      const { depositPaise } = branch
      const fields = take(branch, propertyFields)
      delete fields.depositPaise
      const property = await Property.findOneAndUpdate(
        { slug: branch.slug },
        {
          $set: { ...fields, published: true },
          $setOnInsert: { depositPaise, previewInventory: true },
        },
        { upsert: true, new: true, runValidators: true, session },
      )
      for (const rate of roomRates) {
        const key = { property: property._id, number: rate.number }
        const existing = await Room.findOne(key).session(session)
        if (existing) {
          existing.set({
            name: rate.name,
            rentPaise: rate.rentPaise,
            mealsIncluded: true,
          })
          await existing.save({ session })
          continue
        }
        const [room] = await Room.create(
          [{ ...key, ...rate, depositPaise: 0 }],
          { session },
        )
        await Bed.insertMany(
          Array.from({ length: room.capacity }, (_, index) => ({
            property: property._id,
            room: room._id,
            number: String(index + 1),
          })),
          { session },
        )
      }
    }

    await Property.updateMany(
      { demo: true, slug: { $in: catalog.map((property) => property.slug) } },
      { $set: { published: false } },
      { session },
    )
    await Gallery.updateMany(
      {
        demo: true,
        url: /^\/images\/(?:lounge|olive|oak|fern|bathroom|dining|fitness|exterior)\.webp$/,
      },
      { $set: { published: false } },
      { session },
    )
    for (const photo of gallery) {
      await Gallery.updateOne(
        { url: photo.url },
        { $set: { ...photo, published: true } },
        { upsert: true, runValidators: true, session },
      )
    }
  })
}

if (import.meta.main) {
  if (production)
    throw Error('Preview inventory can only be initialized in development.')
  if (!env.MONGODB_URI)
    throw Error('Configure MONGODB_URI before updating the branch catalogue.')
  await mongoose.connect(env.MONGODB_URI)
  try {
    await Promise.all(
      [Property, Room, Bed, Gallery].map((model) => model.init()),
    )
    await syncBranches()
    console.log(
      'Updated 3 Kharadi branches, 4 room rates per branch and 23 supplied photographs.',
    )
  } finally {
    await mongoose.disconnect()
  }
}
