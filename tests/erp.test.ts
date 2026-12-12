import { test } from 'node:test'
import assert from 'node:assert/strict'
import http from 'node:http'
import { mkdtempSync, unlinkSync, rmdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createERP, type SessionDoc } from '../src/server/integrations/erp'

test('Đăng nhập, lưu phiên, làm mới và gửi Lead', async (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'sv-test-'))
  let stored: SessionDoc | null = null,
    login = 0,
    refresh = 0,
    posts = 0,
    access = '',
    valid = true,
    rejectPost = false,
    expected = 'test1'
  const collection = {
    findOne: async () => stored,
    replaceOne: async (_: unknown, doc: Omit<SessionDoc, '_id'>) => {
      stored = { ...doc, _id: 'igen' }
    },
  }
  const server = http.createServer(async (req, res) => {
    let body = ''
    for await (const chunk of req) body += chunk
    const reply = (status: number, json: object) => {
      res.writeHead(status)
      res.end(JSON.stringify(json))
    }
    if (req.url === '/api/v1/auth/login') {
      login++
      const input = JSON.parse(body)
      if (input.email !== 'test@example.org' || input.password !== expected) return reply(401, {})
      access = 'access-secret-' + login
      valid = true
      res.setHeader('Set-Cookie', [
        'other=1; Path=/',
        'refreshToken=refresh-secret-' + login + '; HttpOnly; Path=/',
      ])
      return reply(200, { user: { email: 'test@example.org' }, accessToken: access })
    }
    if (req.url === '/api/v1/auth/refresh-token') {
      refresh++
      if (!valid || JSON.parse(body).refreshToken !== 'refresh-secret-' + login) return reply(401, {})
      access = 'new-secret-' + refresh
      return reply(200, { accessToken: access })
    }
    if (req.headers.authorization !== 'Bearer ' + access) return reply(401, {})
    if (req.url === '/api/v1/auth/me') return reply(200, { user: { email: 'test@example.org' } })
    if (req.url === '/api/v1/omni-inbox/leads') {
      if (rejectPost) {
        rejectPost = false
        return reply(401, {})
      }
      assert.equal(Object.hasOwn(JSON.parse(body), 'companyCode'), false)
      posts++
      return reply(201, { status: 'success' })
    }
    reply(404, {})
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  t.after(() => {
    server.close()
    unlinkSync(join(dir, 'erp.key'))
    rmdirSync(dir)
  })
  const config = {
    ERP_URL: 'http://127.0.0.1:' + (server.address() as import('node:net').AddressInfo).port,
    ERP_EMAIL: 'test@example.org',
    ERP_PASSWORD: expected,
  }
  let erp = createERP(collection, dir, config)
  assert.ok((await erp.check()).ok)
  assert.equal(posts, 0)
  assert.doesNotMatch(JSON.stringify(stored), /secret|test1/)
  erp = createERP(collection, dir, config)
  assert.ok(await erp.send({}))
  assert.equal(login, 1)
  access = 'expired'
  assert.ok((await Promise.all(Array.from({ length: 5 }, () => erp.send({})))).every(Boolean))
  assert.equal(refresh, 1)
  assert.equal(login, 1)
  valid = false
  access = 'expired'
  assert.ok(await erp.send({}))
  assert.equal(login, 2)
  assert.equal(refresh, 2)
  rejectPost = true
  assert.ok(await erp.send({}))
  assert.equal(refresh, 3)
  assert.equal(posts, 8)
  expected = 'changed'
  erp = createERP(collection, dir, { ...config, ERP_PASSWORD: expected })
  assert.ok((await erp.check()).ok)
  assert.equal(login, 3)
})
