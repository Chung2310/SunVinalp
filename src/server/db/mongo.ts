import type { Product, CustomerRequest } from '../../shared/models'
import { mongoClient } from './client'
import { log, reason } from '../logger'
import { seedProducts } from './seed-products'
export const client = mongoClient()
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
const result = await seedProducts(db)
if (result.inserted) log('info', 'products.seeded', result)
const last = await requests.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
await counters.updateOne(
  { _id: requests.collectionName },
  { $max: { value: last?._id ?? 0 } },
  { upsert: true },
)
export async function nextId(coll: { collectionName: string }) {
  return (await counters.findOneAndUpdate(
    { _id: coll.collectionName },
    { $inc: { value: 1 } },
    { returnDocument: 'after' },
  ))!.value
}
