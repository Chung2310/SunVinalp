import { MongoClient, type MongoClientOptions } from 'mongodb'
import type { Product, CustomerRequest } from '../../shared/models'
import { env } from '../config/env'
import { log, reason } from '../logger'
import seed from './products.json'
const options: MongoClientOptions = { serverSelectionTimeoutMS: 6000 }
if (env.user) {
  options.auth = { username: env.user, password: env.password || '' }
  options.authSource = env.authSource
}
export const client = new MongoClient(env.uri, options)
client.on('close', () => log('info', 'mongo.closed'))
client.on('serverHeartbeatFailed', ({ failure }) =>
  log('warn', 'mongo.heartbeat_failed', { reason: reason(failure) }),
)
await client.connect()
log('info', 'mongo.connected')
export const db = client.db()
export const catalog = db.collection<Product & { _id: number }>('products')
export const requests = db.collection<CustomerRequest<Date> & { _id: number }>('requests')
const counters = db.collection<{ _id: string; value: number }>('counters')
if (!(await catalog.findOne({}))) {
  await catalog.insertMany(
    seed.map(({ source, url, ...item }, id) => ({
      ...item,
      _id: id,
      id,
      active: true,
      image: 'assets/' + id + '.jpg',
      large: 'assets/full' + id + '.jpg',
    })),
  )
}
for (const coll of [catalog, requests]) {
  const last = await coll.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
  await counters.updateOne(
    { _id: coll.collectionName },
    { $max: { value: last?._id ?? 0 } },
    { upsert: true },
  )
}
export async function nextId(coll: { collectionName: string }) {
  return (await counters.findOneAndUpdate(
    { _id: coll.collectionName },
    { $inc: { value: 1 } },
    { returnDocument: 'after' },
  ))!.value
}
