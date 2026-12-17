import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Input } from '../../shared/models'
import { cvError, cvLimit, cvTooLarge, cvUnreadable } from '../../shared/cv'
import { UploadError } from '../integrations/cloudinary'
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
  return parseObject((await readBody(req, max)).toString())
}
async function readBody(req: IncomingMessage, max: number) {
  const chunks = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > max) {
      req.resume()
      throw new UploadError(413, cvTooLarge)
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}
function parseObject(text: string): Input {
  const data = JSON.parse(text)
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw Error()
  return data
}

export async function parseContact(req: IncomingMessage): Promise<{ body: Input; cv?: Buffer }> {
  const type = req.headers['content-type'] || ''
  if (!type.startsWith('multipart/form-data;')) return { body: await parse(req) }
  if (req.headers['sec-fetch-site'] === 'cross-site') throw Error()
  try {
    const bytes = await readBody(req, cvLimit + 20000)
    const form = await new Response(bytes, { headers: { 'Content-Type': type } }).formData()
    const details = form.get('details')
    const cv = form.get('cv')
    if (typeof details !== 'string' || Buffer.byteLength(details) > 16000 || !(cv instanceof File))
      throw Error()
    const body = parseObject(details)
    if (body.topic !== 'Ứng tuyển' || form.getAll('cv').length !== 1)
      throw new UploadError(400, 'Chỉ được đính kèm một CV cho mỗi hồ sơ ứng tuyển.')
    const message = await cvError(cv)
    if (message) throw new UploadError(cv.size > cvLimit ? 413 : 422, message)
    return { body, cv: Buffer.from(await cv.arrayBuffer()) }
  } catch (error) {
    if (error instanceof UploadError) throw error
    throw new UploadError(400, cvUnreadable)
  }
}
