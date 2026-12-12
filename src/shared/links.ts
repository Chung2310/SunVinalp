import type { Product } from './models'
export function imagePath(path: string) {
  if (path.startsWith('https://res.cloudinary.com/')) return path
  return '/' + path.replace(/^\/+/, '')
}
export const groups = ['Tất cả', 'Nước rửa chén', 'Nước lau sàn', 'Giặt & giặt xả', 'Nước xả vải']
export const groupPaths = [
  '/san-pham',
  '/danh-muc/nuoc-rua-chen',
  '/danh-muc/nuoc-lau-san',
  '/danh-muc/nuoc-giat-xa',
  '/danh-muc/nuoc-xa-vai',
]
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
export const productCard = (p: Product) =>
  `<article class="card"><a href="${productPath(p)}"><img src="${escapeHTML(imagePath(p.image))}" alt="${escapeHTML(p.name)}" loading="lazy" width="300" height="300">${escapeHTML(p.name)}</a><div class="line"><span class="price">${money(p.price)}</span><button class="add" data-add="${p.id}" aria-label="Thêm vào giỏ"><i data-lucide="shopping-bag"></i></button></div></article>`
export const categoryLinks = (current = -1) =>
  groups
    .map(
      (name, i) =>
        `<a href="${groupPaths[i]}" ${current === i ? 'class="active" aria-current="page"' : ''}>${name}</a>`,
    )
    .join('')
