import { MongoBulkWriteError, type Db } from 'mongodb'
import { log } from '../logger'
import type { Product } from '../../shared/models'
import seed from './products.json'

// IDs are shared by the original catalog, images and carts. Some variants share a SKU.
export async function seedProducts(db: Db) {
  const catalog = db.collection<Product & { _id: number }>('products')
  const last = await catalog.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
  const maxSeedId = Math.max(...seed.map((p, index) => p.id ?? index))
  // Reserve the original ID range before inserting, even if an admin is adding products.
  await db
    .collection<{ _id: string; value: number }>('counters')
    .updateOne(
      { _id: catalog.collectionName },
      { $max: { value: Math.max(last?._id ?? 0, maxSeedId) } },
      { upsert: true },
    )
  const variants = new Set<string>()
  const operations = seed.map(({ source, url, previousName, id: fixedId, ...item }, index) => {
    const id = fixedId ?? index
    // Keep both variants when the database enforces unique SKU values.
    const sku = variants.has(item.sku) ? item.sku + '-SV' + id : item.sku
    variants.add(item.sku)
    return {
      updateOne: {
        filter: fixedId == null ? { _id: id } : { $or: [{ _id: id }, { sku }] },
        update: {
          $setOnInsert: {
            ...item,
            _id: id,
            sku,
            id,
            active: true,
            image: item.image ?? 'assets/' + id + '.jpg',
            large: item.large ?? 'assets/full' + id + '.jpg',
          },
        },
        upsert: true,
      },
    }
  })
  try {
    const result = await catalog.bulkWrite(operations)
    // Only migrate the original listings with their untouched quote fields.
    for (const [id, p] of seed.entries()) {
      if (!p.previousName) continue
      const { name, code, weight, price, net } = p
      await catalog.updateOne(
        {
          _id: id,
          sku: p.sku,
          name: p.previousName,
          net,
          ...(code === 307
            ? { code, price, weight }
            : { code: { $exists: false }, price: { $exists: false }, weight: { $exists: false } }),
        },
        { $set: { name, code, weight, price } },
      )
    }
    return { inserted: result.upsertedCount, skipped: result.matchedCount }
  } catch (error) {
    if (error instanceof MongoBulkWriteError && error.code === 11000) {
      const index = error.message.match(/index: ([A-Za-z0-9_.-]{1,60}) dup key/)?.[1]
      log('error', 'products.unique_conflict', {
        productId: error.result.getWriteErrors()[0]?.index,
        operation: index,
      })
    }
    throw error
  }
}
