import mongoose from 'mongoose'
import { env, verifyConfig } from './config.js'

let connectionPromise = null

export async function connectDatabase() {
  if (connectionPromise) {
    return connectionPromise
  }

  if (mongoose.connection.readyState === 1) {
    return mongoose.connection
  }

  connectionPromise = (async () => {
    try {
      verifyConfig()

      await mongoose.connect(env.MONGODB_URI, {
        serverSelectionTimeoutMS: 6000,
      })

      const topology =
        await mongoose.connection.db.admin().command({
          hello: 1,
        })

      if (
        !topology.setName &&
        topology.msg !== 'isdbgrid'
      ) {
        throw new Error(
          'Use a MongoDB replica set or Atlas for transactional reservations.',
        )
      }

      await Promise.all(
        Object.values(mongoose.models).map(
          (model) => model.init(),
        ),
      )

      return mongoose.connection
    } catch (error) {
      await mongoose.disconnect().catch(() => {})
      throw error
    } finally {
      connectionPromise = null
    }
  })()

  return connectionPromise
}