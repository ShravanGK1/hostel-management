import mongoose from 'mongoose'

const address = process.argv[2] || '127.0.0.1:27017'
const uri = 'mongodb://' + address + '/admin?directConnection=true'
try {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 6000 })
  const db = mongoose.connection.db
  try {
    await db.command({
      replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: address }] },
    })
  } catch (error) {
    if (error.code !== 23) throw error
  }
  let ready = false
  for (let attempt = 0; attempt < 30 && !ready; attempt++) {
    ready = (await db.command({ hello: 1 })).isWritablePrimary
    if (!ready) await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (!ready) throw Error('Replica set did not elect a primary.')
  console.log('MongoDB replica set is ready.')
} finally {
  await mongoose.disconnect()
}
