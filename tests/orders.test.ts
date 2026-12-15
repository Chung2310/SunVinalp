import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lead } from '../src/server/modules/lead'
import type { Catalog } from '../src/shared/models'
const product = {
  id: 0,
  sku: 'SV1',
  active: true,
  price: 73000,
  name: 'Tery',
  group: 1,
  image: 'small.jpg',
  large: 'big.jpg',
}
const items: Catalog = [product, null, { ...product, id: 2, price: null }]
const order = {
  customerName: 'Khách thử',
  topic: 'Đặt hàng',
  phone: '0900 000 000',
  bag: { 0: 2 },
  consent: 'on',
}
test('Giá lấy từ danh mục, đơn hàng giữ giá lúc gửi', () => {
  const result = lead({ ...order, value: 1 }, items)!
  assert.equal(result.record.value, 146000)
  assert.equal(result.lines[0].price, 73000)
  assert.equal(result.record.phone, '0900000000')
})
test('Từ chối giỏ trống, hàng đã ẩn và số lượng không hợp lệ', () => {
  for (const bag of [{}, { 1: 1 }, { 0: 0 }, { 0: -1 }, { 0: 1000 }, { 0: 1.5 }, { 0: '2' }])
    assert.equal(lead({ ...order, bag }, items), undefined)
})
test('Sản phẩm chưa có giá vẫn giữ được yêu cầu báo giá', () => {
  const result = lead({ ...order, bag: { 2: 1 } }, items)!
  assert.equal(result.lines[0].price, null)
})
test('Tư vấn không yêu cầu giỏ hàng nhưng cần đồng ý lưu thông tin', () => {
  const input = { ...order, bag: {}, topic: 'Tư vấn' }
  assert.ok(lead(input, items))
  assert.equal(lead({ ...input, consent: '' }, items), undefined)
})
test('Sản phẩm nhiều dung tích lấy giá và mã theo lựa chọn', () => {
  const perfume = {
    ...product,
    id: 3,
    name: 'Nước hoa',
    price: 398000,
    options: [
      { label: '100ml', sku: 'P-100', price: 1980000 },
      { label: '15ml', sku: 'P-15', price: 398000 },
    ],
  }
  const catalog: Catalog = [...items, perfume]
  const result = lead({ ...order, bag: { '3:0': 1, '3:1': 2 } }, catalog)!
  assert.deepEqual(
    result.lines.map((l) => [l.id, l.name, l.sku, l.price, l.qty]),
    [
      [3, 'Nước hoa – 100ml', 'P-100', 1980000, 1],
      [3, 'Nước hoa – 15ml', 'P-15', 398000, 2],
    ],
  )
  assert.equal(result.record.value, 2776000)
  for (const bag of [{ 3: 1 }, { '3:2': 1 }, { '0:0': 1 }])
    assert.equal(lead({ ...order, bag }, catalog), undefined)
})
