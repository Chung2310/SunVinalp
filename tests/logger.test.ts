import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { setTimeout as delay } from 'node:timers/promises'
import { accessLog, createLogger, reason, withRecord } from '../src/server/logger'

test('Lọc mức log và loại bỏ dữ liệu ngoài danh sách cho phép', () => {
  const lines: string[] = []
  const emit = createLogger('warn', (line) => lines.push(line))
  const fields = { status: 401, password: 'secret', cookie: 'secret', token: 'secret', body: 'secret' }
  emit('info', 'ignored')
  emit('warn', 'admin.login_failed', fields)
  emit('error', 'erp.http_failed', { reason: reason(new Error('secret')) })
  createLogger('silent', (line) => lines.push(line))('error', 'ignored')
  assert.equal(lines.length, 2)
  assert.doesNotMatch(lines.join(''), /secret|ignored/)
  assert.equal(JSON.parse(lines[0]).status, 401)
  assert.equal(
    reason(
      new Error('fetch failed', { cause: Object.assign(new Error('secret'), { code: 'ECONNRESET' }) }),
    ),
    'ECONNRESET',
  )
})

test('Mã yêu cầu riêng cho từng tác vụ ERP chạy sau phản hồi HTTP', async (t) => {
  const lines: string[] = []
  const emit = createLogger('info', (line) => lines.push(line))
  const tasks: Promise<void>[] = []
  const server = createServer(
    accessLog((req, res) => {
      const id = req.url?.startsWith('/api/contact?') ? 1 : 2
      tasks.push(
        withRecord(id, 'auto', async () => {
          await delay(id === 1 ? 20 : 1)
          emit('warn', 'erp.sync_finished', { state: 'pending' })
        }),
      )
      res.writeHead(id === 1 ? 201 : 404).end()
    }, emit),
  )
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const ids = await Promise.all(
    ['/api/contact?token=secret', '/secret'].map(async (path) => {
      const res = await fetch('http://127.0.0.1:' + address.port + path, {
        method: 'POST',
        headers: { cookie: 'secret', 'x-request-id': 'secret' },
        body: 'secret',
      })
      await res.text()
      return res.headers.get('x-request-id')
    }),
  )
  await Promise.all(tasks)
  assert.doesNotMatch(lines.join(''), /secret/)
  assert.equal(new Set(ids).size, 2)
  assert.equal(lines.length, 4)
  ids.forEach((id, i) => {
    assert.ok(id)
    const rows = lines.map((line) => JSON.parse(line)).filter((row) => row.requestId === id)
    assert.equal(rows.length, 2)
    assert.equal(rows.find((row) => row.event === 'erp.sync_finished').recordId, i + 1)
    assert.equal(rows.find((row) => row.event === 'http.request').level, i ? 'warn' : 'info')
  })
})
