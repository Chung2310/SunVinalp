import { $, money } from '../dom'
import type { Catalog } from '../../shared/models'
declare global {
  const products: Catalog
}
export const icons = () => lucide.createIcons()
export const photo = (i: number) =>
  '<img loading="lazy" src="/' + products[i]!.image + '" alt="' + products[i]!.name + '">'
export let bag: Record<string, number> = {}
export function clearCart() {
  bag = {}
  try {
    localStorage.removeItem('sunBag')
  } catch {}
  refresh()
}
try {
  bag = JSON.parse(localStorage.sunBag || '{}')
} catch {}
if (!bag || typeof bag !== 'object' || Array.isArray(bag)) bag = {}
for (const [key, qty] of Object.entries(bag))
  if (!/^\d+$/.test(key) || !products[+key] || !Number.isInteger(qty) || qty < 1 || qty > 999)
    delete bag[key]
export function change(i: number, n: number) {
  bag[i] = Math.min(999, (bag[i] || 0) + n)
  if (!bag[i]) delete bag[i]
  try {
    localStorage.sunBag = JSON.stringify(bag)
  } catch {}
  refresh()
}
export function refresh() {
  $('sup').textContent = String(Object.values(bag).reduce((a, b) => a + b, 0))
  if ($('#selection')) $('#selection').innerHTML = lines()
}
function lines() {
  let total = 0,
    unknown = false
  const rows = Object.entries(bag)
    .map(([i, n]) => {
      const p = products[+i]!
      total += (p.price || 0) * n
      if (!p.price) unknown = true
      return `<div class="item">${photo(+i)}<div>${p.name}<br><button type="button" aria-label="Giảm số lượng" data-minus="${i}">−</button>${n}<button type="button" aria-label="Tăng số lượng" data-plus="${i}">+</button> <b>${money((p.price || 0) * n)}</b></div></div>`
    })
    .join('')
  return (
    rows +
    (total ? '<p>Tạm tính <b>' + money(total) + '</b></p>' : '') +
    (unknown ? '<small>Sun Vina sẽ báo giá riêng cho các sản phẩm ghi Liên hệ.</small>' : '')
  )
}
export const dialog = $('dialog')
export function modal(content: string, poster = false) {
  dialog.classList.toggle('poster', poster)
  $('#panel').innerHTML = content
  dialog.showModal()
  dialog.scrollTop = 0
  icons()
}
export function cart() {
  modal(
    '<h3>Giỏ hàng</h3>' +
      (lines() || '<p>Chưa có sản phẩm trong giỏ hàng.</p>') +
      '<div class="actions"><a href="/san-pham">Xem sản phẩm</a>' +
      (Object.keys(bag).length ? '<a class="cta" href="/lien-he">Gửi yêu cầu mua hàng</a>' : '') +
      '</div>',
  )
}
