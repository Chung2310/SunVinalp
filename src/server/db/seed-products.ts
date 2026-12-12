import type { Db } from 'mongodb'
import type { Product } from '../../shared/models'
import seed from './products.json'

// IDs are shared by the original catalog, images and carts. Some variants share a SKU.
export async function seedProducts(db: Db) {
  const catalog = db.collection<Product & { _id: number }>('products')
  const last = await catalog.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
  // Reserve the original ID range before inserting, even if an admin is adding products.
  await db
    .collection<{ _id: string; value: number }>('counters')
    .updateOne(
      { _id: catalog.collectionName },
      { $max: { value: Math.max(last?._id ?? 0, seed.length - 1) } },
      { upsert: true },
    )
  const result = await catalog.bulkWrite(
    seed.map(({ source, url, ...item }, id) => ({
      updateOne: {
        filter: { _id: id },
        update: {
          $setOnInsert: {
            ...item,
            id,
            active: true,
            image: 'assets/' + id + '.jpg',
            large: 'assets/full' + id + '.jpg',
          },
        },
        upsert: true,
      },
    })),
  )
  return { inserted: result.upsertedCount, skipped: result.matchedCount }
}
