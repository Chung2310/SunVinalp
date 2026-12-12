import { adminJWT } from './jwt'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { env } from '../config/env'
import { requests } from '../db/mongo'
import { json, parse } from '../http/body'
import { sessions, attempts, random, verify } from './auth'
import { product, products, money } from './products'
import { orderStates, contactStates, states, sync } from './orders'
import { check } from '../integrations/client'
const jwt = adminJWT()
export async function admin(req: IncomingMessage, res: ServerResponse, path: string) {
  const end = (status: number, body: unknown = {}) => json(res, status, body)
  const error = (message: string, status = 400) => end(status, { message })
  const token = req.headers.cookie?.match(/(?:^|;\s*)sun_session=([A-Za-z0-9._-]+)(?:;|$)/)?.[1] ?? ''
  const sid = await jwt.read(token)
  const session = (sessions.get(sid) ?? 0) > Date.now()
  const cookie = (id: string) =>
    res.setHeader(
      'Set-Cookie',
      'sun_session=' +
        id +
        '; HttpOnly; SameSite=Strict; Path=/; Max-Age=' +
        (id ? 28800 : 0) +
        (env.secure ? '; Secure' : ''),
    )
  if (req.method === 'GET' && path === '/api/admin/data' && session) {
    const [items, records] = await Promise.all([
      products(),
      requests
        .find({}, { projection: { _id: 0 } })
        .sort({ id: -1 })
        .toArray(),
    ])
    return end(200, { items, records, orderStates, contactStates })
  }
  if (req.method !== 'POST' || (!session && path !== '/api/admin/login'))
    return error('Vui lòng đăng nhập.', 401)
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
    return error('Nguồn không hợp lệ.', 403)
  let d
  try {
    d = await parse(req, path === '/api/admin/product' ? 3000000 : 16000)
  } catch {
    return error('Dữ liệu không hợp lệ.')
  }
  if (path === '/api/admin/login') {
    const ip = req.socket.remoteAddress ?? ''
    let a = attempts.get(ip)
    if (!a || a.until < Date.now()) {
      a = { count: 0, until: Date.now() + 600000 }
      attempts.set(ip, a)
    }
    if (a.count >= 8) return error('Thử lại sau 10 phút.', 429)
    if (!verify(d.password) || d.username !== env.username) {
      a.count++
      return error('Sai tài khoản hoặc mật khẩu.', 401)
    }
    attempts.delete(ip)
    sessions.delete(sid)
    const id = random()
    sessions.set(id, Date.now() + 28800000)
    cookie(await jwt.issue(id))
    return end(200)
  }
  if (path === '/api/admin/erp-check') return end(200, await check())
  if (path === '/api/admin/logout') {
    sessions.delete(sid)
    cookie('')
    return end(200)
  }
  if (path === '/api/admin/product') {
    const p = await product(d)
    return p ? end(200, p) : error('Kiểm tra mã trùng, tên, giá và ảnh sản phẩm.')
  }
  if (typeof d.id !== 'number' || !Number.isInteger(d.id)) return error('Mã không hợp lệ.')
  if (path === '/api/admin/sync')
    return (await sync(d.id))
      ? end(200)
      : error('Chưa gửi được. Kiểm tra cấu hình và dữ liệu trên ERP trước khi thử lại.', 409)
  if (path === '/api/admin/request') {
    const r = await requests.findOne({ _id: d.id })
    if (
      !r ||
      typeof d.status !== 'string' ||
      !states(r.kind).includes(d.status) ||
      typeof d.note !== 'string' ||
      d.note.length > 2000 ||
      !money(d.amount) ||
      typeof d.paid !== 'boolean' ||
      (d.paid && !d.amount)
    )
      return error('Kiểm tra số tiền và trạng thái.')
    await requests.updateOne(
      { _id: d.id },
      { $set: { status: d.status, note: d.note, amount: d.amount, paid: d.paid } },
    )
    return end(200)
  }
  return end(404)
}
