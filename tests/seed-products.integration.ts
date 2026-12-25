import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { MongoClient } from 'mongodb'
import { seedProducts } from '../src/server/db/seed-products'
import seed from '../src/server/db/products.json'

test('Nạp lại danh mục chỉ bổ sung ID thiếu và giữ thay đổi của admin', async () => {
  const client = new MongoClient('mongodb://127.0.0.1:27017', { serverSelectionTimeoutMS: 3000 })
  await client.connect()
  const db = client.db('sunvina_seed_test_' + randomUUID().replaceAll('-', ''))
  try {
    const products = db.collection<{ _id: number; active: boolean; price?: number | null; image: string }>(
      'products',
    )
    const counters = db.collection<{ _id: string; value: number }>('counters')
    const total = seed.length
    await products.createIndex({ sku: 1 }, { unique: true })
    assert.deepEqual(await seedProducts(db), { inserted: total, skipped: 0 })
    assert.equal(await products.countDocuments(), total)
    const prices = new Map([
      [0, 315000], [2, 315000], [3, 315000],
      [5, 168000], [7, 168000], [8, 168000],
      [9, 37000], [11, 178000], [13, 94000], [23, 37000],
      [18, 182000], [21, 182000], [27, 439000], [28, 111000],
      [29, 198000], [30, 439000], [31, 198000], [52, 158000],
    ])
    for (const [id, price] of prices) {
      assert.equal((await products.findOne({ _id: id }))?.price, price)
    }
    await products.updateMany({ _id: { $in: [...prices.keys()] } }, { $unset: { price: '' } })
    await products.updateOne({ _id: 52 }, { $set: { price: null } })
    await seedProducts(db)
    for (const [id, price] of prices) {
      assert.equal((await products.findOne({ _id: id }))?.price, price)
    }
    assert.equal(await products.countDocuments({ price: null }), 0)
    await products.updateOne({ _id: 52 }, { $set: { price: 160000 } })
    assert.equal(await products.findOne({ _id: 12 }), null)
    const small = await products.findOne({ _id: 13 })
    assert.ok(small)
    for (const active of [false, true]) {
      const retired = {
        ...small,
        _id: 12,
        id: 12,
        sku: '893852383598',
        name: 'Nước lau sàn sinh học Tery hoa hạ 3,8 lít (xanh)',
        active,
      }
      await products.insertOne(retired)
      await seedProducts(db)
      assert.equal(await products.findOne({ _id: 12 }), null)
      assert.deepEqual(await products.findOne({ _id: 13 }), small)
    }
    assert.equal(await products.findOne({ _id: 10 }), null)
    const kept = await products.findOne({ _id: 11 })
    assert.ok(kept)
    await products.updateOne({ _id: 11 }, { $set: { sku: '893852383659-SV11' } })
    const duplicate = {
      ...kept,
      _id: 10,
      id: 10,
      name: 'Nước lau sàn sinh học Tery hoa hạ 10 lít (xanh)',
      image: 'assets/10.jpg',
      large: 'assets/full10.jpg',
    }
    // The retired listing predates the new price on the retained product.
    delete duplicate.price
    await products.insertOne(duplicate)
    await seedProducts(db)
    assert.equal((await products.findOne({ _id: 52 }))?.price, 160000)
    assert.equal(await products.findOne({ _id: 12 }), null)
    assert.equal((await products.findOne({ _id: 13 }))?.active, true)
    assert.equal(await products.findOne({ _id: 10 }), null)
    assert.ok(await products.findOne({ _id: 11 }))
    // Recreate one original listing and one with a price edited by an admin.
    for (const id of [1, 6]) {
      await products.updateOne(
        { _id: id },
        {
          $set: { name: seed.find((p) => p.id === id)!.previousName },
          $unset: { code: '', weight: '', price: '' },
        },
      )
    }
    await products.updateOne({ _id: 6 }, { $set: { price: 12345 } })
    assert.deepEqual(await seedProducts(db), { inserted: 0, skipped: total })
    assert.equal((await products.findOne({ _id: 1 }))?.price, 315000)
    assert.equal((await products.findOne({ _id: 6 }))?.price, 12345)
    const custom = { active: false, price: 12345, image: 'uploads/custom.jpg' }
    await products.updateOne({ _id: 0 }, { $set: custom })
    const edited = await products.findOne({ _id: 0 })
    const missing = await products.findOneAndDelete({ _id: 14 })
    assert.ok(missing)
    const maxId = Math.max(...seed.map((p) => p.id))
    assert.equal((await counters.findOne({ _id: 'products' }))?.value, maxId)
    await products.insertOne({ _id: maxId + 1, ...custom })
    await counters.updateOne({ _id: 'products' }, { $set: { value: total + 10 } })
    const results = await Promise.all([seedProducts(db), seedProducts(db)])
    assert.equal(results[0].inserted + results[1].inserted, 1)
    assert.deepEqual(await products.findOne({ _id: 0 }), edited)
    assert.deepEqual(await products.findOne({ _id: 14 }), missing)
    assert.equal(await products.findOne({ _id: 12 }), null)
    assert.equal(await products.findOne({ _id: 10 }), null)
    assert.equal(await products.countDocuments(), total + 1)
    assert.equal((await counters.findOne({ _id: 'products' }))?.value, total + 10)
  } finally {
    try {
      await db.dropDatabase()
    } finally {
      await client.close()
    }
  }
})
