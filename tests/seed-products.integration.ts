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
    const products = db.collection<{ _id: number; active: boolean; price?: number; image: string }>(
      'products',
    )
    const counters = db.collection<{ _id: string; value: number }>('counters')
    const total = seed.length
    await products.createIndex({ sku: 1 }, { unique: true })
    assert.deepEqual(await seedProducts(db), { inserted: total, skipped: 0 })
    assert.equal(await products.countDocuments(), total)
    assert.deepEqual(await seedProducts(db), { inserted: 0, skipped: total })
    const custom = { active: false, price: 12345, image: 'uploads/custom.jpg' }
    await products.updateOne({ _id: 0 }, { $set: custom })
    const edited = await products.findOne({ _id: 0 })
    const missing = await products.findOneAndDelete({ _id: 10 })
    assert.ok(missing)
    await products.insertOne({ _id: total, ...custom })
    await counters.updateOne({ _id: 'products' }, { $set: { value: total + 10 } })
    const results = await Promise.all([seedProducts(db), seedProducts(db)])
    assert.equal(results[0].inserted + results[1].inserted, 1)
    assert.deepEqual(await products.findOne({ _id: 0 }), edited)
    assert.deepEqual(await products.findOne({ _id: 10 }), missing)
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
