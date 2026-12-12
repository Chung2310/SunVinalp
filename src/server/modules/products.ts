import { catalog, nextId } from '../db/mongo'
import { random } from './auth'
import type { Product, Input, Catalog } from '../../shared/models'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { env } from '../config/env'
const dir = env.dir
export async function products(): Promise<Product[]> {
  return catalog
    .find({}, { projection: { _id: 0 } })
    .sort({ id: 1 })
    .toArray()
}
export async function storefront() {
  const result: Catalog = []
  for (const item of await products()) result[item.id] = item.active ? item : null
  return result
}
const clean = (v: unknown, n: number) =>
  typeof v === 'string' && v.length <= n && !/[<>"\x00-\x1f]/.test(v) ? v.trim() : ''
export const money = (n: unknown): n is number | null =>
  n === null || (typeof n === 'number' && Number.isSafeInteger(n) && n >= 0 && n <= 1e12)
export async function product(d: Input) {
  const id = d.id
  if (id != null && (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0)) return
  const old: Partial<Product> | null = id == null ? {} : await catalog.findOne({ _id: id })
  if (!old) return
  if (typeof d.group !== 'number' || typeof d.active !== 'boolean' || !money(d.price)) return
  const p: Product = {
    image: old.image || 'assets/b0.webp',
    large: old.large || old.image || 'assets/b0.webp',
    id: id ?? -1,
    name: clean(d.name, 150),
    sku: clean(d.sku, 60),
    net: clean(d.net, 40),
    group: d.group,
    active: d.active,
    price: d.price,
    code: clean(d.code, 40),
    weight: clean(d.net, 40),
  }
  if (!p.name || !p.sku || ![1, 2, 3, 4].includes(p.group) || p.price === 0) return
  if (p.sku !== old.sku && (await catalog.findOne({ sku: p.sku }))) return
  if (d.photo) {
    if (typeof d.photo !== 'string' || !d.photo.startsWith('data:image/jpeg;base64,')) return
    const bytes = Buffer.from(d.photo.split(',')[1], 'base64')
    if (bytes.length > 2000000 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) return
    const file = random() + '.jpg'
    writeFileSync(join(dir, file), bytes)
    p.image = p.large = 'uploads/' + file
  }
  if (id == null) {
    p.id = await nextId(catalog)
    await catalog.insertOne({ ...p, _id: p.id })
  } else await catalog.replaceOne({ _id: id }, p)
  return p
}
export function upload(path: string) {
  if (/^\/uploads\/[a-f0-9]{48}\.jpg$/.test(path)) return join(dir, path.slice(9))
}
