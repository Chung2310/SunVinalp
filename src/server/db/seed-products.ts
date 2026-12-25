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
    // Retire the original duplicate even when the previous release already hid it.
    if (await catalog.findOne({ _id: 13, sku: '893852383697', net: '3600 g' })) {
      await catalog.deleteOne({
        _id: 12,
        sku: '893852383598',
        name: 'Nước lau sàn sinh học Tery hoa hạ 3,8 lít (xanh)',
        net: '3600 g',
      })
    }
    // Backfill only untouched listings. The original quote explicitly left code 404 null.
    const approvedPrices = new Set([0, 2, 3, 5, 7, 8, 9, 11, 13, 18, 21, 23, 27, 28, 29, 30, 31, 52])
    await catalog.bulkWrite(
      seed.filter((p) => approvedPrices.has(p.id)).map(({ id, sku, name, net, price }) => ({
        updateOne: {
          filter: {
            _id: id, sku, name, net: net ?? { $exists: false },
            ...(id === 52
              ? { code: 404, price: null }
              : { price: { $exists: false }, code: { $exists: false } }),
          },
          update: { $set: { price } },
        },
      })),
    )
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
