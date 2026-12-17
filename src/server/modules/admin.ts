import { adminJWT } from './jwt'
import { log } from '../logger'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { env } from '../config/env'
import { requests } from '../db/mongo'
import { json, parse } from '../http/body'
import { sessions, attempts, random, verify } from './auth'
import { product, products, money } from './products'
import { orderStates, contactStates, states, sync } from './orders'
import { check } from '../integrations/client'
import { saveNews, listNews } from './news'
import { listJobs, saveJob } from './jobs'
import { applicationStates, isApplication } from '../../shared/models'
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
  const download = path.match(/^\/api\/admin\/cv\/(\d+)$/)
  if (req.method === 'GET' && download && session) {
    const row = await requests.findOne(
      { _id: Number(download[1]), 'record.answers.topic': 'Ứng tuyển' },
      { projection: { cv: 1 } },
    )
    if (!row?.cv) return error('Không tìm thấy CV.', 404)
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="CV-SV${row._id}.pdf"`,
      'Cache-Control': 'private, no-store',
    })
    return res.end(row.cv.value())
  }
  if (req.method === 'GET' && path === '/api/admin/data' && session) {
    const [items, records, jobs, news] = await Promise.all([
      products(),
      requests
        .find({}, { projection: { _id: 0, cv: 0 } })
        .sort({ id: -1 })
        .toArray(),
      listJobs(true),
      listNews(),
    ])
    return end(200, { items, records, jobs, news, orderStates, contactStates })
  }
  if (req.method !== 'POST' || (!session && path !== '/api/admin/login'))
    return error('Vui lòng đăng nhập.', 401)
  if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
    return error('Nguồn không hợp lệ.', 403)
  let d
  try {
    d = await parse(req, ['/api/admin/product', '/api/admin/news'].includes(path) ? 3000000 : 16000)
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
    if (a.count >= 8) {
      log('warn', 'admin.login_limited')
      return error('Thử lại sau 10 phút.', 429)
    }
    if (!verify(d.password) || d.username !== env.username) {
      a.count++
      log('warn', 'admin.login_failed')
      return error('Sai tài khoản hoặc mật khẩu.', 401)
    }
    attempts.delete(ip)
    sessions.delete(sid)
    const id = random()
    sessions.set(id, Date.now() + 28800000)
    cookie(await jwt.issue(id))
    log('info', 'admin.login')
    return end(200)
  }
  if (path === '/api/admin/erp-check') {
    const result = await check()
    log(result.ok ? 'info' : 'warn', 'admin.erp_check', { state: result.ok ? 'ok' : 'failed' })
    return end(200, result)
  }
  if (path === '/api/admin/logout') {
    sessions.delete(sid)
    cookie('')
    log('info', 'admin.logout')
    return end(200)
  }
  if (path === '/api/admin/news') {
    const post = await saveNews(d)
    if (!post) return error('Kiểm tra tiêu đề, mô tả, nội dung và ảnh bìa bài viết.')
    log('info', d.id == null ? 'news.created' : 'news.updated', {
      recordId: post.id,
      active: post.active,
    })
    return end(200, post)
  }
  if (path === '/api/admin/job') {
    const job = await saveJob(d)
    if (!job) return error('Kiểm tra tên vị trí, nơi làm việc và mô tả tuyển dụng.')
    log('info', d.id == null ? 'job.created' : 'job.updated', { recordId: job.id, active: job.active })
    return end(200, job)
  }
  if (path === '/api/admin/product') {
    const p = await product(d)
    if (p)
      log('info', d.id == null ? 'product.created' : 'product.updated', {
        productId: p.id,
        active: p.active,
      })
    return p ? end(200, p) : error('Kiểm tra mã trùng, tên, giá và ảnh sản phẩm.')
  }
  if (typeof d.id !== 'number' || !Number.isInteger(d.id)) return error('Mã không hợp lệ.')
  if (path === '/api/admin/sync')
    return (await sync(d.id, 'admin'))
      ? end(200)
      : error('Chưa gửi được. Kiểm tra cấu hình và dữ liệu trên ERP trước khi thử lại.', 409)
  if (path === '/api/admin/request') {
    const r = await requests.findOne({ _id: d.id }, { projection: { cv: 0 } })
    if (
      !r ||
      typeof d.status !== 'string' ||
      !(isApplication(r) ? [...applicationStates, r.status] : states(r.kind)).includes(d.status) ||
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
    log('info', 'record.updated', { recordId: d.id, kind: r.kind, state: d.status, paid: d.paid })
    return end(200)
  }
  return end(404)
}
