import { createHash, randomUUID } from 'node:crypto'
import { log } from '../logger'

type Folder = 'products' | 'news'
type Config = Record<string, string | undefined>

export class UploadError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
  }
}

export async function savePhoto(
  photo: unknown,
  folder: Folder,
  config: Config = process.env,
  send = fetch,
) {
  const prefix = 'data:image/jpeg;base64,'
  if (typeof photo !== 'string' || !photo.startsWith(prefix)) return
  const bytes = Buffer.from(photo.slice(prefix.length), 'base64')
  if (
    bytes.length > 2_000_000 ||
    bytes[0] !== 255 ||
    bytes[1] !== 216 ||
    bytes[2] !== 255 ||
    bytes.at(-2) !== 255 ||
    bytes.at(-1) !== 217
  )
    return
  const cloud = config.CLOUDINARY_CLOUD_NAME?.trim()
  const key = config.CLOUDINARY_API_KEY?.trim()
  const secret = config.CLOUDINARY_API_SECRET?.trim()
  if (!cloud || !/^[a-zA-Z0-9_-]+$/.test(cloud) || !key || !secret) {
    log('error', 'cloudinary.unconfigured', { operation: folder })
    throw new UploadError(503, 'Chưa cấu hình đầy đủ Cloudinary trên máy chủ.')
  }
  const publicId = 'sunvina/' + folder + '/' + randomUUID()
  const timestamp = String(Math.floor(Date.now() / 1000))
  const signature = createHash('sha256')
    .update('overwrite=false&public_id=' + publicId + '&timestamp=' + timestamp + secret)
    .digest('hex')
  const body = new FormData()
  body.set('file', new Blob([bytes], { type: 'image/jpeg' }), 'photo.jpg')
  body.set('api_key', key)
  body.set('public_id', publicId)
  body.set('timestamp', timestamp)
  body.set('overwrite', 'false')
  body.set('signature', signature)
  let status: number | undefined
  try {
    const response = await send('https://api.cloudinary.com/v1_1/' + cloud + '/image/upload', {
      method: 'POST',
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    })
    status = response.status
    if (!response.ok) throw new Error()
    const data = await response.json()
    if (
      data.public_id !== publicId ||
      typeof data.secure_url !== 'string' ||
      !data.secure_url.startsWith('https://res.cloudinary.com/' + cloud + '/image/upload/')
    )
      throw new Error()
    log('info', 'cloudinary.uploaded', { operation: folder, status })
    return data.secure_url as string
  } catch (error) {
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    log('error', 'cloudinary.upload_failed', {
      operation: folder,
      status,
      reason: timedOut ? 'TIMEOUT' : status ? 'RESPONSE' : 'NETWORK',
    })
    throw new UploadError(
      timedOut ? 504 : 502,
      status === 401 || status === 403
        ? 'Cloudinary từ chối xác thực. Kiểm tra cấu hình trên máy chủ.'
        : 'Không thể tải ảnh lên Cloudinary. Vui lòng thử lại.',
    )
  }
}
