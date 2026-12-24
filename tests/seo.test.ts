import test from 'node:test'
import assert from 'node:assert/strict'
import { adminJWT } from '../src/server/modules/jwt'
import { slug, productPath, groupPaths, matchesCategory } from '../src/shared/links'
import { articlePaths } from '../src/shared/articles'
import seed from '../src/server/db/products.json'
test('Danh mục chăm sóc gộp đúng nhóm và giữ nguyên bộ lọc con', () => {
  const members = (path: string) =>
    [1, 2, 3, 4, 5, 6, 7].filter((group) => matchesCategory(groupPaths.indexOf(path), group))
  assert.deepEqual(members('/danh-muc/cham-soc-nha-cua'), [1, 2, 6, 7])
  assert.deepEqual(members('/danh-muc/chat-tay-rua'), [6])
  assert.deepEqual(members('/danh-muc/nuoc-lau-kinh'), [7])
  assert.deepEqual(members('/danh-muc/cham-soc-quan-ao'), [3, 4])
  assert.deepEqual(members('/danh-muc/nuoc-hoa'), [5])
  assert.deepEqual(members('/san-pham'), [1, 2, 3, 4, 5, 6, 7])
})
test('URL tiếng Việt, dung tích và tên trùng', () => {
  assert.equal(slug('Nước giặt đậm đặc 3,8 lít'), 'nuoc-giat-dam-dac-3-8-lit')
  assert.equal(new Set(seed.map((p) => p.id)).size, seed.length)
  assert.equal(new Set(seed.map((p) => p.sku)).size, seed.length)
  const paths = seed.map((p) => productPath({ ...p, active: true, image: '', large: '' }))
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
