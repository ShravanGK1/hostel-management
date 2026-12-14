import { isDeepStrictEqual } from 'node:util'
import mongoose from 'mongoose'

const { BSON, MongoClient } = mongoose.mongo
const documentOptions = { promoteValues: false }
const sameDocument = (left, right) =>
  BSON.serialize(left).equals(BSON.serialize(right))
const documentKey = (document) =>
  BSON.EJSON.stringify(document._id, { relaxed: false })
const indexSpec = (index) =>
  Object.fromEntries(
    Object.entries(index).filter(
      ([key]) => !['v', 'ns', 'background'].includes(key),
    ),
  )
const collections = (db) => db.listCollections().toArray()

async function readSource(db, session) {
  const snapshot = []
  for (const entry of await collections(db)) {
    if (entry.type !== 'collection')
      throw new Error('Unsupported source collection type: ' + entry.type)
    const collection = db.collection(entry.name)
    const documents = await collection
      .find({}, { ...documentOptions, session })
      .toArray()
    const indexes = (await collection.indexes())
      .filter((index) => index.name !== '_id_')
      .map(indexSpec)
    snapshot.push({ ...entry, documents, indexes })
  }
  return snapshot
}

async function findMissing(target, source) {
  const sourceByName = new Map(source.map((entry) => [entry.name, entry]))
  const pending = new Map()
  for (const entry of await collections(target)) {
    const expected = sourceByName.get(entry.name)
    if (
      !expected ||
      entry.type !== expected.type ||
      !isDeepStrictEqual(entry.options, expected.options)
    ) {
      throw new Error(
        'Destination collection differs from the source: ' + entry.name,
      )
    }
    const collection = target.collection(entry.name)
    const missing = new Map(
      expected.documents.map((document) => [documentKey(document), document]),
    )
    for await (const current of collection.find({}, documentOptions)) {
      const key = documentKey(current)
      const original = missing.get(key)
      if (!original || !sameDocument(original, current)) {
        throw new Error(
          'Destination documents differ from the source in ' +
            entry.name +
            '. Use an empty database.',
        )
      }
      missing.delete(key)
    }
    const expectedIndexes = new Map(
      expected.indexes.map((index) => [index.name, index]),
    )
    for (const index of await collection.indexes()) {
      if (
        index.name !== '_id_' &&
        !isDeepStrictEqual(indexSpec(index), expectedIndexes.get(index.name))
      ) {
        throw new Error(
          'Destination indexes differ from the source in ' +
            entry.name +
            '. Use an empty database.',
        )
      }
    }
    pending.set(entry.name, [...missing.values()])
  }
  return pending
}

export async function copyAtlasDatabase(
  sourceUri,
  atlasUri,
  { check = false } = {},
) {
  if (!sourceUri || !atlasUri || sourceUri === atlasUri)
    throw new Error(
      'Provide separate MongoDB source and destination connections.',
    )
  const options = { serverSelectionTimeoutMS: 7000 }
  const sourceClient = new MongoClient(sourceUri, options)
  const atlasClient = new MongoClient(atlasUri, options)
  try {
    await sourceClient.connect()
    await atlasClient.connect()
    const source = sourceClient.db()
    const target = atlasClient.db()
    if (source.databaseName === target.databaseName) {
      throw new Error(
        'Choose a destination database name different from the source.',
      )
    }
    await target.command({ ping: 1 })
    const session = sourceClient.startSession({ snapshot: true })
    let snapshot
    try {
      snapshot = await readSource(source, session)
    } finally {
      await session.endSession()
    }
    if (!snapshot.length)
      throw new Error('The source database has no collections.')
    const pending = await findMissing(target, snapshot)
    const summary = {
      collections: snapshot.length,
      documents: snapshot.reduce(
        (count, entry) => count + entry.documents.length,
        0,
      ),
      target: target.databaseName,
    }
    if (check) return summary
    for (const { name, options, documents } of snapshot) {
      const existing = pending.has(name)
      const collection = existing
        ? target.collection(name)
        : await target.createCollection(name, options)
      const missing = existing ? pending.get(name) : documents
      if (missing.length) await collection.insertMany(missing)
    }
    const remaining = await findMissing(target, snapshot)
    if (
      remaining.size !== snapshot.length ||
      [...remaining.values()].some((documents) => documents.length)
    ) {
      throw new Error(
        'The destination did not match the source snapshot after copying.',
      )
    }
    for (const { name, indexes } of snapshot) {
      if (indexes.length) await target.collection(name).createIndexes(indexes)
    }
    return summary
  } finally {
    await Promise.allSettled([sourceClient.close(), atlasClient.close()])
  }
}

if (import.meta.main) {
  const { env } = await import('./config.js')
  const [mode] = process.argv.slice(2)
  const atlasUri = env.ATLAS_MONGODB_URI?.trim()
  if (!['--check', '--copy'].includes(mode)) {
    console.error(
      'Choose --check to validate the connection or --copy to migrate records.',
    )
    process.exitCode = 1
  } else if (
    !/^mongodb\+srv:\/\/[^/]+\.mongodb\.net\/nakshatra_stays(?:\?|$)/i.test(
      atlasUri || '',
    )
  ) {
    console.error(
      'Set ATLAS_MONGODB_URI to the Atlas connection string for /nakshatra_stays in server/.env.',
    )
    process.exitCode = 1
  } else {
    try {
      const summary = await copyAtlasDatabase(env.MONGODB_URI, atlasUri, {
        check: mode === '--check',
      })
      console.log(
        `${mode === '--check' ? 'Ready to copy' : 'Copied and verified'} ${summary.documents} documents across ${summary.collections} collections in ${summary.target}.`,
      )
    } catch (error) {
      const safeMessage =
        error.message.startsWith('Destination ') ||
        error.message.startsWith('The source ') ||
        error.message.startsWith('Choose a destination ') ||
        error.message ===
          'The destination did not match the source snapshot after copying.'
      console.error(
        safeMessage
          ? error.message
          : 'MongoDB migration failed (' +
              (error.codeName || error.code || error.name) +
              '). Check Atlas connection, access list, and database user permissions.',
      )
      process.exitCode = 1
    }
  }
}
