import { requests, nextId } from '../db/mongo'
import type { Lead, Line } from '../../shared/models'
import { send } from '../integrations/client'
export const orderStates = ['Mới', 'Đã xác nhận', 'Đang giao', 'Hoàn tất', 'Đã hủy']
export const contactStates = ['Mới', 'Đang xử lý', 'Hoàn tất', 'Đã hủy']
export const states = (kind: string) => (kind === 'order' ? orderStates : contactStates)
export async function receive(record: Lead, lines: Line[]) {
  const kind = record.answers.topic === 'Đặt hàng' ? 'order' : 'contact'
  const amount = lines.some((l) => l.price == null) ? null : record.value
  const id = await nextId(requests)
  await requests.insertOne({
    _id: id,
    id,
    created: new Date(),
    kind,
    record,
    lines,
    status: 'Mới',
    note: '',
    sync: 'pending',
    amount,
    paid: false,
  })
  return id
}
export async function sync(id: number) {
  const row = await requests.findOneAndUpdate(
    { _id: id, sync: { $in: ['pending', 'failed'] } },
    { $set: { sync: 'sending' } },
  )
  if (!row) return false
  let state: 'failed' | 'pending' | 'sent' = 'failed'
  try {
    row.record.lastInteraction += ' #SV' + id
    state = (await send(row.record)) ? 'sent' : 'pending'
  } catch {
  } finally {
    await requests.updateOne({ _id: id }, { $set: { sync: state } })
  }
  return state === 'sent'
}
