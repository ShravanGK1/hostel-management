import mongoose from 'mongoose'
import { createApp } from './app.js'
import { brand, env, logger, verifyConfig } from './config.js'
import { deliverBookingEmails, expireReservations } from './bookings.js'

try {
  verifyConfig()
  await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 6000 })
  const topology = await mongoose.connection.db.admin().command({ hello: 1 })
  if (!topology.setName && topology.msg !== 'isdbgrid')
    throw Error(
      'Use a MongoDB replica set or Atlas for transactional reservations.',
    )
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()))
  const server = createApp().listen(Number(env.PORT || 5000), () =>
    logger.info({ port: Number(env.PORT || 5000) }, brand + ' API ready'),
  )
  const expiry = setInterval(
    () =>
      expireReservations().catch((error) =>
        logger.warn({ name: error.name }, 'Reservation cleanup failed'),
      ),
    30000,
  ).unref()
  const mail = setInterval(
    () =>
      deliverBookingEmails().catch((error) =>
        logger.warn(
          { name: error.name },
          'Booking email worker could not complete',
        ),
      ),
    30000,
  ).unref()
  for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => {
      clearInterval(expiry)
      clearInterval(mail)
      server.close(async () => {
        await mongoose.disconnect()
        process.exit(0)
      })
    })
} catch (error) {
  logger.error(
    {
      name: error.name,
      reason: error.name === 'Error' ? error.message : undefined,
    },
    'Startup failed',
  )
  process.exit(1)
}
