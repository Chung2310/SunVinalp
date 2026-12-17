import { serve } from './http/static'
import http from 'node:http'
import { accessLog, log, reason } from './logger'

import { admin } from './modules/admin'
import { storefront } from './modules/products'
import { lead } from './modules/lead'
import { openPosition } from './modules/jobs'
import { UploadError } from './integrations/cloudinary'
import { receive, sync, recentPurchases } from './modules/orders'
import { json, parseContact } from './http/body'
import { env } from './config/env'
import { listenError } from './config/port'
import { client } from './db/mongo'
const { port: PORT, host: HOST } = env
const counts = new Map<string, number>()
setInterval(() => counts.clear(), 60000).unref()
const server = http
  .createServer(
    accessLog(async (req, res) => {
      try {
        const path = req.url!.split('?')[0]
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('X-Frame-Options', 'DENY')
        if (path === '/healthz' && (req.method === 'GET' || req.method === 'HEAD')) {
          try {
            await client.db().command({ ping: 1 }, { timeoutMS: 3000 })
            return json(res, 200, { status: 'ok' })
          } catch (error) {
            log('error', 'mongo.ping_failed', { reason: reason(error) })
            return json(res, 503, { status: 'unavailable' })
          }
        }
        if (path.startsWith('/api/admin/')) return await admin(req, res, path)
        if (path === '/api/recent-purchases' && req.method === 'GET')
          return json(res, 200, await recentPurchases())
        if (path === '/api/contact' && req.method === 'POST') {
          const ip = req.socket.remoteAddress ?? ''
          counts.set(ip, (counts.get(ip) || 0) + 1)
          if (counts.get(ip)! > 20) return json(res, 429, { received: false })
          let result
          let submission
          try {
            submission = await parseContact(req)
          } catch (error) {
            if (error instanceof UploadError) throw error
            return json(res, 400, { received: false })
          }
          const { body, cv } = submission
          result = lead(body, await storefront())
          if (!result) return json(res, 400, { received: false })
          let job
          if (result.record.answers.topic === 'Ứng tuyển' && body.jobId != null && body.jobId !== '') {
            job = await openPosition(body.jobId)
            if (!job) return json(res, 409, { received: false })
            result.record.productOfChoice = ('Ứng tuyển: ' + job.title + ' · ' + job.location).slice(
              0,
              200,
            )
          }
          const id = await receive(result.record, result.lines, job, cv)
          void sync(id, 'auto')
          return json(res, 201, { received: true, id })
        }
        if (!['GET', 'HEAD'].includes(req.method || '')) return json(res, 404, {})
        return await serve(req.url!, res)
      } catch (e) {
        if (e instanceof UploadError && !res.headersSent)
          return json(res, e.status, { message: e.message })
        if (reason(e) !== 'ENOENT') log('error', 'http.exception', { reason: reason(e) })
        if (!res.headersSent) json(res, reason(e) === 'ENOENT' ? 404 : 500, { received: false })
        else res.destroy()
      }
    }),
  )
  .on('error', (error: NodeJS.ErrnoException) => {
    log('error', 'server.listen_failed', {
      reason: reason(error),
      detail: listenError(error.code, HOST, PORT),
    })
    process.exitCode = 1
    void client.close()
  })
  .listen(PORT, HOST, () => log('info', 'server.started', { port: PORT }))

for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    log('info', 'server.stopping', { signal })
    server.close(() => void client.close())
  })
