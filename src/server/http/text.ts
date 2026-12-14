import type { ServerResponse } from 'node:http'
import { gzipSync } from 'node:zlib'

export function acceptsGzip(res: ServerResponse) {
  res.setHeader('Vary', 'Accept-Encoding')
  return (res.req.headers['accept-encoding'] || '').split(',').some((entry) => {
    const [name, quality] = entry.toLowerCase().trim().split(/\s*;\s*q=/)
    return name === 'gzip' && (quality === undefined || Number(quality) > 0)
  })
}

export function sendText(res: ServerResponse, type: string, body: string, status = 200) {
  const compress = body.length > 1024 && acceptsGzip(res)
  if (compress) res.setHeader('Content-Encoding', 'gzip')
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache' })
  res.end(compress ? gzipSync(body, { level: 4 }) : body)
}
