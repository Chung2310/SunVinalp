import assert from 'node:assert/strict'
import test from 'node:test'
import { adminPage, adminPaths } from '../src/shared/admin-paths'
import { requestTabs } from '../src/client/admin/requests'

test('Mỗi mục quản trị có đường dẫn riêng, kể cả các mục con Liên hệ', () => {
  for (const [page, path] of Object.entries(adminPaths)) {
    assert.equal(adminPage(path), page)
    assert.equal(adminPage(path + '/'), page)
  }
  for (const tab of requestTabs) assert.match(adminPaths[tab.page], /^\/admin\/lien-he\//)
  assert.equal(adminPage('/admin'), 'order')
  assert.equal(adminPage('/admin.html'), 'order')
  assert.equal(adminPage('/admin/lien-he'), 'review')
  assert.equal(adminPage('/admin/khong-ton-tai'), undefined)
  assert.equal(adminPage('/admin.js'), undefined)
})
