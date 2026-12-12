import { env } from '../config/env'
import { db } from '../db/mongo'
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
const { username: ADMIN_USERNAME, adminPassword: ADMIN_PASSWORD } = env
export const random = () => randomBytes(24).toString('hex')
const admins = db.collection<{ _id: string; username: string; salt: string; hash: string }>('admins')
const existing = await admins.findOne({ _id: 'admin' })
const salt = existing?.salt || random()
const hash = scryptSync(ADMIN_PASSWORD, salt, 64).toString('hex')
if (existing?.username !== ADMIN_USERNAME || existing?.hash !== hash) {
  await admins.replaceOne({ _id: 'admin' }, { username: ADMIN_USERNAME, salt, hash }, { upsert: true })
}
export function verify(password: unknown) {
  if (typeof password !== 'string' || !password || password.length > 200) return false
  return timingSafeEqual(Buffer.from(hash, 'hex'), scryptSync(password, salt, 64))
}
export const sessions = new Map<string, number>(),
  attempts = new Map<string, { count: number; until: number }>()
setInterval(() => {
  for (const [id, until] of sessions) if (until < Date.now()) sessions.delete(id)
  for (const [ip, a] of attempts) if (a.until < Date.now()) attempts.delete(ip)
}, 60000).unref()
