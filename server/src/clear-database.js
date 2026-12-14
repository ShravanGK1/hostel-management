import mongoose from 'mongoose'
import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { env } from './config.js'
import { User } from './models.js'

const activityCollections = [
  'bookings',
  'payments',
  'rentinvoices',
  'servicerequests',
  'reviews',
]

if (env.NODE_ENV === 'production')
  throw Error('Database clearing is disabled in production.')
if (!env.MONGODB_URI) throw Error('Configure MONGODB_URI before clearing data.')

await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 })
try {
  const db = mongoose.connection.db
  if (!db) throw Error('MongoDB connected without a selected database.')
  if (['admin', 'config', 'local'].includes(db.databaseName))
    throw Error('Refusing to clear a MongoDB system database.')

  const demoResidents = await db
    .collection(User.collection.name)
    .distinct('_id', { demo: true, role: 'resident' })
  const residentFilter = { demo: true, user: { $in: demoResidents } }
  const demoBookings = await db
    .collection('bookings')
    .find(residentFilter, { projection: { _id: 1 } })
    .toArray()
  const bookingIds = demoBookings.map(({ _id }) => _id)
  const targets = await Promise.all([
    ...activityCollections.map(async (name) => ({
      name,
      filter: residentFilter,
      count: await db.collection(name).countDocuments(residentFilter),
    })),
    ...['bookingemails', 'reservations'].map(async (name) => {
      const filter = { booking: { $in: bookingIds } }
      return {
        name,
        filter,
        count: await db.collection(name).countDocuments(filter),
      }
    }),
  ])
  const demoTargets = targets.filter(({ count }) => count > 0)

  if (demoTargets.length === 0) {
    console.log('No demo resident activity found. Nothing to clear.')
  } else {
    console.log(
      'Database: ' +
        db.databaseName +
        '\nDemo resident activity to delete: ' +
        demoTargets
          .map(({ name, count }) => name + ' (' + count + ')')
          .join(', ') +
        '\nAll user accounts and other records will be preserved.',
    )

    const prompt = createInterface({ input: stdin, output: stdout })
    let confirmation
    try {
      confirmation = await prompt.question(
        'Type "clear ' + db.databaseName + '" to continue: ',
      )
    } finally {
      prompt.close()
    }

    if (confirmation.trim() !== 'clear ' + db.databaseName)
      throw Error('Confirmation did not match; no data was removed.')

    const session = await mongoose.startSession()
    let results = []
    try {
      await session.withTransaction(async () => {
        results = []
        for (const { name, filter } of demoTargets) {
          const { deletedCount } = await db
            .collection(name)
            .deleteMany(filter, { session })
          results.push({ name, deletedCount })
        }
      })
    } finally {
      await session.endSession()
    }

    for (const { name, deletedCount } of results)
      console.log('Cleared ' + name + ': ' + deletedCount + ' document(s).')
    console.log('Database cleanup complete.')
  }
} finally {
  await mongoose.disconnect()
}
