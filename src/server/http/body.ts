import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Input } from '../../shared/models'
export function json(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  })
  res.end(JSON.stringify(body))
}
export async function parse(req: IncomingMessage, max = 16000): Promise<Input> {
  if (
    req.headers['content-type']?.split(';')[0] !== 'application/json' ||
    req.headers['sec-fetch-site'] === 'cross-site'
  )
    throw Error()
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > max) throw Error()
    chunks.push(chunk)
  }
  const data = JSON.parse(Buffer.concat(chunks).toString())
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error()
  return data
}
