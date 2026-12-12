import test from 'node:test'
import assert from 'node:assert/strict'
import { listenError, parsePort } from '../src/server/config/port'

test('PORT hợp lệ, gồm cả hai giá trị biên', () => {
  for (const value of ['1', '4317', '49317', '65535']) assert.equal(parsePort(value), Number(value))
})

test('PORT trống, sai định dạng hoặc ngoài phạm vi bị từ chối', () => {
  for (const value of [undefined, '', ' ', '0', '-1', '65536', '04317', '1e3', '0xF0', '1.5', 'abc']) {
    assert.throws(() => parsePort(value), /PORT/)
  }
})

test('Thông báo lỗi khi khởi động chỉ rõ cấu hình cần kiểm tra', () => {
  assert.match(listenError('EADDRINUSE', 'localhost', 8080), /8080 đang được sử dụng/)
  assert.match(listenError('EACCES', 'localhost', 80), /quyền/)
  assert.match(listenError('EADDRNOTAVAIL', 'invalid', 8080), /HOST/)
})
