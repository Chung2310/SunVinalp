import { requests, nextId } from '../db/mongo'
import type { Lead, Line, CustomerRequest } from '../../shared/models'
import { send } from '../integrations/client'
import { log, reason, withRecord } from '../logger'
export const orderStates = ['Mới', 'Đã xác nhận', 'Đang giao', 'Hoàn tất', 'Đã hủy']
export const contactStates = ['Mới', 'Đang xử lý', 'Hoàn tất', 'Đã hủy']
export const states = (kind: string) => (kind === 'order' ? orderStates : contactStates)
export async function receive(record: Lead, lines: Line[], job?: CustomerRequest['job']) {
  const kind = record.answers.topic === 'Đặt hàng' ? 'order' : 'contact'
  const amount = lines.some((l) => l.price == null) ? null : record.value
  const id = await nextId(requests)
  await requests.insertOne({
    _id: id,
    id,
    created: new Date(),
    kind,
    ...(job ? { job } : {}),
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
