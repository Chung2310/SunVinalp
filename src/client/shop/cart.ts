import { $, money } from '../dom'
import { escapeHTML, imagePath, productPath } from '../../shared/links'
import type { Catalog } from '../../shared/models'
declare global {
  const products: Catalog
}
export const icons = () => lucide.createIcons()
export const photo = (i: number) =>
  '<img loading="lazy" src="' +
  escapeHTML(imagePath(products[i]!.image)) +
  '" alt="' +
  escapeHTML(products[i]!.name) +
  '">'
export const dialog = $('dialog')
export function modal(content: string, poster = false) {
  dialog.classList.toggle('poster', poster)
  $('#panel').innerHTML = content
  dialog.showModal()
  dialog.scrollTop = 0
  icons()
}

function loadBag(): Record<string, number> {
  try {
    const stored = JSON.parse(localStorage.getItem('sunBag') || '{}')
    if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
      const result: Record<string, number> = {}
      for (const [id, n] of Object.entries(stored)) {
        if (
          /^(0|[1-9]\d*)$/.test(id) &&
          products[+id] &&
          typeof n === 'number' &&
          Number.isInteger(n) &&
          n >= 1 &&
          n <= 999
        )
          result[id] = n
      }
      return result
    }
  } catch {}
  return {}
}
export let bag = loadBag()
function save() {
  try {
    if (Object.keys(bag).length) localStorage.setItem('sunBag', JSON.stringify(bag))
    else localStorage.removeItem('sunBag')
  } catch {}
  refresh()
}
export function clearCart() {
  bag = {}
  save()
}
export function change(i: number, n: number) {
  if (!products[i] || !Number.isInteger(n)) return
  const next = (bag[i] || 0) + n
  if (next <= 0) delete bag[i]
  else bag[i] = Math.min(999, next)
  save()
}
function contents(full: boolean) {
  let total = 0,
    quote = 0,
    count = 0
  const rows = Object.entries(bag)
    .map(([key, n]) => {
      const i = +key,
        p = products[i]!,
        name = escapeHTML(p.name)
      count += n
      if (p.price) total += p.price * n
      else quote += n
      return `<article class="basket-row">
      <a class="basket-img" href="${productPath(p)}">${photo(i)}</a>
      <div class="basket-info"><a href="${productPath(p)}">${name}</a><small>${money(p.price)}${p.price ? ' / sản phẩm' : ''}</small></div>
      <div class="stepper">
      <button type="button" data-minus="${i}" aria-label="Giảm số lượng" ${n === 1 ? 'disabled' : ''}>−</button>
      <input type="number" inputmode="numeric" min="1" max="999" data-qty="${i}" value="${n}" aria-label="Số lượng ${name}">
      <button type="button" data-plus="${i}" aria-label="Tăng số lượng" ${n === 999 ? 'disabled' : ''}>+</button></div>
      <b>${money((p.price || 0) * n)}</b>
      <button type="button" class="remove-line" data-remove="${i}" aria-label="Xóa ${name}"><i data-lucide="trash-2"></i></button>
    </article>`
    })
    .join('')
  if (!rows)
    return `<div class="basket-empty"><i data-lucide="shopping-bag"></i><h3>Giỏ hàng đang trống</h3><a class="cta" href="/san-pham">Khám phá sản phẩm</a></div>`
  const summary = `<div class="basket-total" role="status"><span>Tạm tính</span><b>${money(total)}</b></div>
    ${quote ? `<p>${quote} sản phẩm cần báo giá riêng${total ? ', chưa tính vào tạm tính' : ''}.</p>` : ''}`
  if (!full) return rows + summary
  return `<div class="basket-layout">
    <section><div class="basket-heading"><b>${count} sản phẩm</b><button type="button" data-clear>Xóa tất cả</button></div>${rows}
    <a class="back-shop" href="/san-pham">← Tiếp tục mua sắm</a></section>
    <div class="basket-summary"><h2>Tóm tắt đơn hàng</h2>${summary}
    <p>Sun Vina sẽ liên hệ để xác nhận giá và phí giao hàng.</p>
    <a class="cta" href="/dat-hang">Tiến hành đặt hàng <i data-lucide="arrow-right"></i></a></div></div>`
}
function preview() {
  return (
    '<h3>Giỏ hàng</h3>' +
    contents(false) +
    (Object.keys(bag).length
      ? '<div class="actions"><a href="/gio-hang">Xem giỏ hàng</a><a class="cta" href="/dat-hang">Đặt hàng</a></div>'
      : '')
  )
}
export function cart() {
  modal('<div id="mini-cart">' + preview() + '</div>')
}
export function refresh() {
  const count = Object.values(bag).reduce((a, b) => a + b, 0)
  $('.cart sup').textContent = String(count)
  $('.cart').setAttribute('aria-label', 'Giỏ hàng, ' + count + ' sản phẩm')
  if ($('#basket')) $('#basket').innerHTML = contents(true)
  if ($('#selection')) $('#selection').innerHTML = count ? contents(false) : ''
  if (dialog.open && $('#mini-cart')) $('#mini-cart').innerHTML = preview()
  icons()
}
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return
  const btn = event.target.closest('button')
  if (!btn) return
  const d = btn.dataset
  if ('clear' in d) {
    if (window.confirm('Xóa tất cả sản phẩm khỏi giỏ hàng?')) clearCart()
    return
  }
  const key = d.minus ?? d.plus ?? d.remove
  if (key === undefined) return
  const area = btn.closest('#basket,#mini-cart,#selection')
  change(+key, 'remove' in d ? -bag[key] : 'plus' in d ? 1 : -1)
  area
    ?.querySelector<HTMLButtonElement>('[data-' + ('plus' in d ? 'plus' : 'minus') + '="' + key + '"]')
    ?.focus({ preventScroll: true })
})
document.addEventListener('change', (event) => {
  const field = event.target
  if (!(field instanceof HTMLInputElement) || field.dataset.qty === undefined) return
  const key = field.dataset.qty
  const n = field.valueAsNumber
  if (!Number.isInteger(n) || n < 1 || n > 999) {
    field.value = String(bag[key])
    return
  }
  change(+key, n - bag[key])
})
function sync() {
  bag = loadBag()
  refresh()
}
window.addEventListener('storage', (e) => {
  if (e.key === 'sunBag' || e.key === null) sync()
})
window.addEventListener('pageshow', (e) => {
  if (e.persisted) sync()
})
