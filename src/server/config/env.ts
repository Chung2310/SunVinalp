import { ConfigError } from '../config/error'
import { mkdirSync } from 'node:fs'
import { parsePort } from './port'
function required(name: string) {
  const value = process.env[name]
  if (!value?.trim()) throw new ConfigError('Thiếu ' + name + ' trong .env')
  return value
}
export const env = {
  port: parsePort(process.env.PORT),
  host: process.env.HOST || '127.0.0.1',
  dir: process.env.SUN_DATA || 'data',
  username: required('ADMIN_USERNAME'),
  adminPassword: required('ADMIN_PASSWORD'),
  secure: process.env.COOKIE_SECURE === 'true',
}
mkdirSync(env.dir, { recursive: true, mode: 0o700 })
