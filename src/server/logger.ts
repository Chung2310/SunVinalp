import { AsyncLocalStorage } from 'node:async_hooks'
import { randomUUID } from 'node:crypto'
import type { RequestListener } from 'node:http'

const levels = ['debug', 'info', 'warn', 'error', 'silent'] as const
type Level = Exclude<(typeof levels)[number], 'silent'>
const context = new AsyncLocalStorage<{
  requestId?: string
  recordId?: number
  trigger?: 'admin' | 'auto'
}>()

export function withRecord<T>(recordId: number, trigger: 'admin' | 'auto', run: () => T) {
  return context.run({ ...context.getStore(), recordId, trigger }, run)
}

interface Fields {
  inserted?: number
  skipped?: number
  method?: string
  route?: string
  status?: number
  durationMs?: number
  port?: number
  recordId?: number
  kind?: 'order' | 'contact'
  state?: string
  paid?: boolean
  productId?: number
  active?: boolean
  operation?: string
  reason?: string
  signal?: string
  detail?: string
}

export function reason(error: unknown): string {
  if (!(error instanceof Error)) return 'UNKNOWN'
  if (['LOGIN', 'PROFILE', 'REFRESH', 'CHALLENGE', 'AUTH_WAIT'].includes(error.message))
    return error.message
  for (const e of [error, error.cause]) {
    if (!(e instanceof Error)) continue
    const code = (e as NodeJS.ErrnoException).code
    if (typeof code === 'number') return 'DB_' + code
    if (
      code &&
      /^(ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|EACCES|ENOENT|EADDRINUSE|ENOSPC|ERR_INVALID_URL|UND_ERR_CONNECT_TIMEOUT)$/.test(
        code,
      )
    )
      return code
  }
  return /^(Mongo[A-Za-z]+Error|SyntaxError|TimeoutError|TypeError|RangeError|AbortError)$/.test(
    error.name,
  )
    ? error.name
    : 'UNKNOWN'
}

export function createLogger(
  minimum = process.env.LOG_LEVEL,
  write = (line: string, level: Level) =>
    level === 'error' || level === 'warn' ? console.error(line) : console.log(line),
) {
  const threshold = levels.findIndex((level) => level === minimum?.trim().toLowerCase())
  return (level: Level, event: string, fields: Fields = {}) => {
    if (levels.indexOf(level) < (threshold < 0 ? 1 : threshold)) return
    // Never serialize request, response, exception or business objects.
    const {
      inserted,
      skipped,
      method,
      route,
      status,
      durationMs,
      port,
      recordId,
      kind,
      state,
      paid,
      productId,
      active,
      operation,
      reason,
      signal,
      detail,
    } = fields
    write(
      JSON.stringify({
        time: new Date().toISOString(),
        service: 'sunvina',
        level,
        event,
        inserted,
        skipped,
        recordId,
        ...context.getStore(),
        method,
        route,
        status,
        durationMs,
        port,
        kind,
        state,
        paid,
        productId,
        active,
        operation,
        reason,
        signal,
        detail,
      }),
      level,
    )
  }
}
export const log = createLogger()

function routeName(path: string) {
  if (/^\/api\/admin\/(login|logout|data|product|job|news|request|sync|erp-check)$/.test(path))
    return path
  if (
    [
      '/',
      '/healthz',
      '/api/contact',
      '/admin',
      '/lien-he',
      '/dat-hang',
      '/tin-tuc',
      '/robots.txt',
      '/sitemap.xml',
    ].includes(path)
  )
    return path
  if (/^\/(assets|uploads)\//.test(path) || /\.(css|js)$/.test(path)) return 'static'
  return 'page'
}

export function accessLog(handler: RequestListener, emit = log): RequestListener {
  return (req, res) =>
    context.run({ requestId: randomUUID() }, () => {
      res.setHeader('X-Request-ID', context.getStore()!.requestId!)
      const route = routeName((req.url || '').split('?')[0])
      const start = performance.now()
      const done = AsyncLocalStorage.bind(() => {
        res.off('finish', done)
        res.off('close', done)
        const status = res.writableFinished ? res.statusCode : 499
        const level =
          status >= 500
            ? 'error'
            : status >= 400
              ? 'warn'
              : route === 'static' || route === '/healthz'
                ? 'debug'
                : 'info'
        emit(level, 'http.request', {
          route,
          method: req.method,
          status,
          durationMs: Math.round(performance.now() - start),
        })
      })
      res.once('finish', done)
      res.once('close', done)
      handler(req, res)
    })
}
