import { MongoBulkWriteError, type Db } from 'mongodb'
import { log } from '../logger'
import type { Product } from '../../shared/models'
import seed from './products.json'

// IDs are shared by the catalog, images and carts. Never reuse retired IDs.
export async function seedProducts(db: Db) {
  const catalog = db.collection<Product & { _id: number }>('products')
  const last = await catalog.findOne({}, { sort: { _id: -1 }, projection: { _id: 1 } })
  const maxSeedId = Math.max(...seed.map((p) => p.id))
  // Reserve the original ID range before inserting, even if an admin is adding products.
  await db
    .collection<{ _id: string; value: number }>('counters')
    .updateOne(
      { _id: catalog.collectionName },
      { $max: { value: Math.max(last?._id ?? 0, maxSeedId) } },
      { upsert: true },
    )
  const operations = seed.map(({ source, url, previousName, id, ...item }) => {
    return {
      updateOne: {
        filter: { $or: [{ _id: id }, { sku: item.sku }] },
        update: {
          $setOnInsert: {
            ...item,
            _id: id,
            id,
            active: item.active ?? true,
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
    // Some older databases used a suffix for the second copy under a unique SKU index.
    const hoaHa = { group: 2, net: '9500 g', name: 'Nước lau sàn sinh học Tery hoa hạ 10 lít' }
    const sku = '893852383659'
    if (await catalog.findOne({ ...hoaHa, _id: 11, id: 11, sku: { $in: [sku, sku + '-SV11'] } })) {
      await catalog.deleteOne({
        ...hoaHa,
        _id: 10,
        id: 10,
        sku,
        name: hoaHa.name + ' (xanh)',
        image: 'assets/10.jpg',
        large: 'assets/full10.jpg',
        price: { $exists: false },
        code: { $exists: false },
      })
    }
    // The two 3.8 L listings have different SKUs. Keep the old SKU for order history.
    const smallHoaHa = { group: 2, net: '3600 g', name: 'Nước lau sàn sinh học Tery hoa hạ 3,8 lít' }
    if (await catalog.findOne({ ...smallHoaHa, _id: 13, sku: '893852383697', active: true })) {
      await catalog.updateOne(
        {
          ...smallHoaHa,
          _id: 12,
          sku: '893852383598',
          name: smallHoaHa.name + ' (xanh)',
          active: true,
          image: 'assets/12.jpg',
          large: 'assets/full12.jpg',
          price: null,
        },
        { $set: { active: false } },
      )
    }
    // Only migrate the original listings with their untouched quote fields.
    for (const p of seed) {
      if (!p.previousName) continue
      const { name, code, weight, price, net } = p
      await catalog.updateOne(
        {
          _id: p.id,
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
