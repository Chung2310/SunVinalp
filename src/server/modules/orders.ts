import { requests, nextId } from '../db/mongo'
import { Binary } from 'mongodb'
import type { Lead, Line, CustomerRequest } from '../../shared/models'
import { send } from '../integrations/client'
import { log, reason, withRecord } from '../logger'
export const orderStates = ['Mới', 'Đã xác nhận', 'Đang giao', 'Hoàn tất', 'Đã hủy']
export const contactStates = ['Mới', 'Đang xử lý', 'Hoàn tất', 'Đã hủy']
export const states = (kind: string) => (kind === 'order' ? orderStates : contactStates)
export async function recentPurchases() {
  const rows = await requests
    .find(
      { kind: 'order', status: 'Hoàn tất', created: { $gte: new Date(Date.now() - 30 * 86400000) } },
      { projection: { _id: 0, 'record.customerName': 1, 'lines.id': 1 } },
    )
    .sort({ _id: -1 })
    .limit(8)
    .toArray()
  return rows.flatMap(({ record, lines }) => {
    if (!lines?.length) return []
    const initial = record.customerName.trim().split(/\s+/).at(-1)?.match(/^\p{L}/u)?.[0]
    return [{ id: lines[0].id, buyer: initial ? initial.toUpperCase() + '***' : 'Một khách hàng' }]
  })
}
export async function receive(record: Lead, lines: Line[], job?: CustomerRequest['job'], cv?: Buffer) {
  const kind = record.answers.topic === 'Đặt hàng' ? 'order' : 'contact'
  const amount = lines.some((l) => l.price == null) ? null : record.value
  const id = await nextId(requests)
  await requests.insertOne({
    _id: id,
    id,
    created: new Date(),
    kind,
    ...(job ? { job } : {}),
    ...(cv ? { cv: new Binary(cv), cvSize: cv.length } : {}),
    record,
    lines,
    status: 'Mới',
    note: '',
    sync: 'pending',
    amount,
    paid: false,
  })
  log('info', 'record.created', { recordId: id, kind })
  return id
}
export function sync(id: number, trigger: 'admin' | 'auto') {
  return withRecord(id, trigger, async () => {
    log('info', 'erp.sync_started')
    try {
      return await syncRecord(id)
    } catch (error) {
      log('error', 'erp.sync_storage_failed', { reason: reason(error) })
      if (trigger === 'auto') return false
      throw error
    }
  })
}
async function syncRecord(id: number) {
  const row = await requests.findOneAndUpdate(
    { _id: id, sync: { $in: ['pending', 'failed'] } },
    { $set: { sync: 'sending' } },
    { projection: { cv: 0 } },
  )
  if (!row) {
    log('warn', 'erp.sync_skipped')
    return false
  }
  let state: 'failed' | 'pending' | 'sent' = 'failed'
  try {
    row.record.lastInteraction += ' #SV' + id
    state = (await send(row.record)) ? 'sent' : 'pending'
  } catch (error) {
    log('error', 'erp.send_failed', { reason: reason(error) })
  }
  await requests.updateOne({ _id: id }, { $set: { sync: state } })
  log(state === 'sent' ? 'info' : state === 'pending' ? 'warn' : 'error', 'erp.sync_finished', { state })
  return state === 'sent'
}
