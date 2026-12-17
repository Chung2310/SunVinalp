import type { Product, CustomerRequest, Job, NewsPost } from '../../shared/models'
import { articles, articlePaths } from '../../shared/articles'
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
export const jobs = db.collection<Job & { _id: number }>('recruitment_jobs')
export const newsPosts = db.collection<NewsPost & { _id: number }>('news_posts')
export const requests = db.collection<CustomerRequest<Date> & { _id: number; cv?: import('mongodb').Binary }>('requests')
const counters = db.collection<{ _id: string; value: number }>('counters')
const result = await seedProducts(db)
if (result.inserted) log('info', 'products.seeded', result)
await newsPosts.bulkWrite(
  articles.slice(0, 4).map(([title, n, summary, content], id) => ({
    updateOne: {
      filter: { _id: id },
      update: {
        $setOnInsert: {
          id,
          title,
          summary,
          content,
          path: articlePaths[id],
          image: 'assets/b' + n + '.webp',
          active: true,
        },
      },
      upsert: true,
    },
  })),
)
for (const collection of [requests, jobs, newsPosts]) {
  const last = await collection.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
  await counters.updateOne(
    { _id: collection.collectionName },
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
