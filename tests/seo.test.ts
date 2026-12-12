import test from 'node:test'
import assert from 'node:assert/strict'
import { adminJWT } from '../src/server/modules/jwt'
import { slug, productPath, groupPaths } from '../src/shared/links'
import { articlePaths } from '../src/shared/articles'
import seed from '../src/server/db/products.json'
test('URL tiếng Việt, dung tích và tên trùng', () => {
  assert.equal(slug('Nước giặt đậm đặc 3,8 lít'), 'nuoc-giat-dam-dac-3-8-lit')
  const paths = seed.map((p, id) => productPath({ ...p, id, active: true, image: '', large: '' }))
  const all = [...paths, ...groupPaths, ...articlePaths]
  assert.equal(new Set(all).size, all.length)
  assert.ok(all.every((url) => /^\/[a-z0-9/-]+$/.test(url)))
})
test('JWT admin có thời hạn, không chứa mật khẩu và từ chối chữ ký sai', async () => {
  const jwt = adminJWT('a'.repeat(48))
  const token = await jwt.issue('example')
  const claims = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
  assert.equal(claims.exp - claims.iat, 28800)
  assert.equal(claims.password, undefined)
  assert.equal(await jwt.read(token), 'example')
  assert.equal(await adminJWT('b'.repeat(48)).read(token), '')
  assert.equal(await jwt.read('invalid'), '')
})
