import { catalog, nextId } from '../db/mongo'
import { savePhoto } from '../integrations/cloudinary'
import type { Product, Input, Catalog } from '../../shared/models'
import { join } from 'node:path'
import { groups } from '../../shared/links'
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
    // The admin form has no size fields, so keep the sizes a product already has.
    ...(old.options ? { options: old.options } : {}),
  }
  if (!p.name || !p.sku || !Number.isInteger(p.group) || p.group < 1 || p.group >= groups.length || p.price === 0) return
  if (p.sku !== old.sku && (await catalog.findOne({ sku: p.sku }))) return
  if (d.photo) {
    const image = await savePhoto(d.photo, 'products')
    if (!image) return
    p.image = p.large = image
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
