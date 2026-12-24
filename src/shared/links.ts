import type { Catalog, Product } from './models'
declare const __IMAGE_VERSIONS__: Record<string, string>
const versions = typeof __IMAGE_VERSIONS__ === 'undefined' ? {} : __IMAGE_VERSIONS__
export function imagePath(path: string) {
  if (path.startsWith('https://res.cloudinary.com/')) return path
  const url = '/' + path.replace(/^\/+/, '')
  return versions[url] ? url + '?v=' + versions[url] : url
}
export const groups = [
  'Tất cả',
  'Nước rửa chén',
  'Nước lau sàn',
  'Giặt & giặt xả',
  'Nước xả vải',
  'Nước hoa',
  'Chất tẩy rửa',
  'Nước lau kính',
]
// These collections are storefront filters, not categories assigned by admins.
export const collections = [
  { name: 'Chăm sóc nhà cửa', path: '/danh-muc/cham-soc-nha-cua', members: [1, 2, 6, 7] },
  { name: 'Chăm sóc quần áo', path: '/danh-muc/cham-soc-quan-ao', members: [3, 4] },
]
export const categoryNames = [...groups, ...collections.map((c) => c.name)]
export const groupPaths = [
  '/san-pham',
  '/danh-muc/nuoc-rua-chen',
  '/danh-muc/nuoc-lau-san',
  '/danh-muc/nuoc-giat-xa',
  '/danh-muc/nuoc-xa-vai',
  '/danh-muc/nuoc-hoa',
  '/danh-muc/chat-tay-rua',
  '/danh-muc/nuoc-lau-kinh',
  ...collections.map((c) => c.path),
]
export const matchesCategory = (category: number, group: number) =>
  category <= 0 || (collections[category - groups.length]?.members.includes(group) ?? category === group)
// Brand shown after the category name in listing titles.
export const groupBrand = (group: number) => (group === 5 ? 'Lapari' : 'Tery')
export const normalize = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd')
export const slug = (s: string) =>
  normalize(s)
    .replace(/(\d),(\d)/g, '$1-$2')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
export const productPath = (p: Product) => '/san-pham/' + (slug(p.name) || 'tery') + '-' + p.id
export const money = (n?: number | null) => (n ? n.toLocaleString('vi-VN') + ' ₫' : 'Liên hệ')
export const escapeHTML = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
// Cart keys are the product id, or `id:option` for a product sold in several sizes.
export function cartItem(key: string, items: Catalog) {
  const m = key.match(/^(0|[1-9]\d{0,5})(?::(0|[1-9]\d?))?$/)
  const p = m ? items[+m[1]] : null
  if (!m || !p) return
  if (!p.options?.length)
    return m[2] === undefined ? { p, name: p.name, sku: p.sku, price: p.price ?? null } : undefined
  const o = m[2] === undefined ? undefined : p.options[+m[2]]
  if (!o) return
  return { p, name: p.name + ' – ' + o.label, sku: o.sku, price: o.price }
}
const cardPrice = (p: Product) => {
  const prices = (p.options ?? []).flatMap((o) => (o.price ? [o.price] : []))
  return prices.length
    ? (prices.length > 1 ? 'Từ ' : '') + money(Math.min(...prices))
    : money(p.price)
}
export const imageCaption = (p: Product) =>
  /^assets\/tery-(mock|icheck)-\d+\.jpg$/.test(p.image)
    ? '<small class="image-caption">Hình ảnh mô tả</small>'
    : ''
export const productCard = (p: Product) =>
  `<article class="card"><a href="${productPath(p)}"><img src="${escapeHTML(imagePath(p.image))}" alt="${escapeHTML(p.name)}" loading="lazy" width="300" height="300">${imageCaption(p)}${escapeHTML(p.name)}</a><div class="line"><span class="price">${cardPrice(p)}</span><button class="add" data-add="${p.id}" aria-label="Thêm vào giỏ"><i data-lucide="shopping-bag"></i></button></div></article>`
export const categoryLinks = (current = -1) =>
  [0, ...collections.map((_, i) => groups.length + i), ...groups.slice(1).map((_, i) => i + 1)]
    .map(
      (i) =>
        `<a href="${groupPaths[i]}" ${current === i ? 'class="active" aria-current="page"' : ''}>${categoryNames[i]}</a>`,
    )
    .join('')
