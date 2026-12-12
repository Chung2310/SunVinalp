import { ConfigError } from '../config/error'
export interface SessionDoc {
  _id: string
  payload: string
  iv: string
  tag: string
  updatedAt: Date
}
interface Storage {
  findOne(filter: { _id: string }): Promise<SessionDoc | null>
  replaceOne(
    filter: { _id: string },
    doc: Omit<SessionDoc, '_id'>,
    opts: { upsert: boolean },
  ): Promise<unknown>
}
interface Tokens {
  accessToken?: string
  refreshToken?: string | null
}
interface AuthResult {
  accessToken?: string
  refreshToken?: string
}
type ERPConfig = Record<string, string | undefined>
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { log, reason } from '../logger'

function localKey(dir: string) {
  const file = join(dir, 'erp.key')
  try {
    writeFileSync(file, randomBytes(32), { mode: 0o600, flag: 'wx' })
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
  }
  const key = readFileSync(file)
  if (key.length !== 32) throw new ConfigError('Khóa ERP không hợp lệ.')
  return key
}
function nearExpiry(token?: string | null) {
  if (!token) return true
  try {
    const { exp } = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString())
    return typeof exp === 'number' && exp * 1000 <= Date.now() + 30000
  } catch {
    return false
  }
}
function cookie(res: Response) {
  const text = res.headers.getSetCookie().find((v) => v.startsWith('refreshToken='))
  return text ? decodeURIComponent(text.split(';')[0].slice('refreshToken='.length)) : null
}
export function createERP(collection: Storage, dir: string, config: ERPConfig = process.env) {
  const { ERP_URL, ERP_EMAIL, ERP_PASSWORD } = config
  if (!ERP_URL || !ERP_EMAIL || !ERP_PASSWORD) {
    return {
      send: async () => {
        log('warn', 'erp.unconfigured')
        return false
      },
      check: async () => ({
        ok: false,
        message: 'Thiếu ERP_URL, ERP_EMAIL hoặc ERP_PASSWORD trong .env.',
      }),
    }
  }
  const base = new URL(ERP_URL)
  if (
    base.protocol !== 'https:' &&
    !(base.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(base.hostname))
  )
    throw new ConfigError('ERP_URL cần dùng HTTPS.')
  const key = localKey(dir)
  const context = Buffer.from(JSON.stringify([base.origin, ERP_EMAIL, ERP_PASSWORD]))
  const filter = { _id: 'igen' }
  let current: Tokens | undefined,
    loading: Promise<Tokens> | null = null,
    renewing: Promise<Tokens> | null = null,
    retryAt = 0
  async function restore(): Promise<Tokens> {
    const doc = await collection.findOne(filter)
    if (!doc) return {}
    try {
      const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(doc.iv, 'base64'))
      decipher.setAAD(context)
      decipher.setAuthTag(Buffer.from(doc.tag, 'base64'))
      return JSON.parse(decipher.update(doc.payload, 'base64', 'utf8') + decipher.final('utf8'))
    } catch {
      log('warn', 'erp.session_unreadable')
      return {}
    }
  }
  async function save(tokens: Tokens) {
    const iv = randomBytes(12)
    const cipher = createCipheriv('aes-256-gcm', key, iv)
    cipher.setAAD(context)
    const payload = Buffer.concat([cipher.update(JSON.stringify(tokens)), cipher.final()])
    await collection.replaceOne(
      filter,
      {
        payload: payload.toString('base64'),
        iv: iv.toString('base64'),
        tag: cipher.getAuthTag().toString('base64'),
        updatedAt: new Date(),
      },
      { upsert: true },
    )
    current = tokens
    return tokens
  }
  async function request(
    path: 'auth/login' | 'auth/me' | 'auth/refresh-token' | 'omni-inbox/leads',
    body: unknown,
    access?: string,
  ) {
    const start = performance.now()
    try {
      const response = await fetch(new URL('/api/v1/' + path, base), {
        method: body ? 'POST' : 'GET',
        redirect: 'error',
        signal: AbortSignal.timeout(9000),
        headers: {
          'Content-Type': 'application/json',
          ...(access ? { Authorization: 'Bearer ' + access } : {}),
        },
        body: body ? JSON.stringify(body) : undefined,
      })
      log(response.ok ? 'debug' : response.status >= 500 ? 'error' : 'warn', 'erp.http', {
        operation: path,
        status: response.status,
        durationMs: Math.round(performance.now() - start),
      })
      return response
    } catch (error) {
      log('error', 'erp.http_failed', {
        operation: path,
        reason: reason(error),
        durationMs: Math.round(performance.now() - start),
      })
      throw error
    }
  }
  async function renew() {
    if (Date.now() < retryAt) throw Error('AUTH_WAIT')
    const old = current?.refreshToken
    if (!nearExpiry(old)) {
      const response = await request('auth/refresh-token', { refreshToken: old })
      if (response.ok) {
        const data = (await response.json()) as AuthResult
        if (!data.accessToken) throw Error('REFRESH')
        return save({
          accessToken: data.accessToken,
          refreshToken: cookie(response) || data.refreshToken || old,
        })
      }
      if (response.status !== 401) throw Error('REFRESH')
    }
    const response = await request('auth/login', {
      email: ERP_EMAIL,
      password: ERP_PASSWORD,
      rememberMe: true,
    })
    if (response.status !== 200) {
      retryAt = Date.now() + 60000
      throw Error(response.status === 202 ? 'CHALLENGE' : 'LOGIN')
    }
    const data = (await response.json()) as AuthResult
    if (!data.accessToken) throw Error('LOGIN')
    return save({
      accessToken: data.accessToken,
      refreshToken: cookie(response) || data.refreshToken || null,
    })
  }
  async function session(rejected?: Tokens) {
    if (!current) {
      loading ??= restore().finally(() => (loading = null))
      const saved = await loading
      current ??= saved
    }
    if (renewing) return renewing
    if (current !== rejected && !nearExpiry(current.accessToken)) return current
    renewing = renew().finally(() => (renewing = null))
    return renewing
  }
  async function run(record?: object) {
    let tokens = await session()
    for (let attempt = 0; attempt < 2; attempt++) {
      const me = await request('auth/me', null, tokens.accessToken)
      if (me.status !== 401) {
        if (!me.ok) throw Error('PROFILE')
        if (!(await me.json()).user) throw Error('PROFILE')
        if (!record) return true
        const response = await request('omni-inbox/leads', record, tokens.accessToken)
        if (response.status !== 401)
          return response.status === 201 && (await response.json()).status === 'success'
      }
      // Only a definitive rejection is safe to retry after a lead POST.
      if (attempt === 0) tokens = await session(tokens)
    }
    throw Error('LOGIN')
  }
  const messages: Record<string, string> = {
    LOGIN: 'Không đăng nhập được ERP. Kiểm tra email và mật khẩu.',
    AUTH_WAIT: 'Đợi một phút trước khi đăng nhập lại.',
    CHALLENGE: 'ERP yêu cầu xác thực bổ sung. Hãy dùng tài khoản tích hợp phù hợp.',
  }
  return {
    send: run,
    check: async () => {
      try {
        await run()
        return { ok: true, message: 'Đã xác thực tài khoản ERP.' }
      } catch (e) {
        log('warn', 'erp.check_failed', { reason: reason(e) })
        return {
          ok: false,
          message:
            messages[e instanceof Error ? e.message : ''] ||
            'Chưa kết nối được ERP. Kiểm tra máy chủ và cấu hình.',
        }
      }
    },
  }
}
