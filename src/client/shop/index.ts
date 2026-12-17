import { collections, escapeHTML, imagePath, productPath } from '../../shared/links'
import { loopShelf } from './shelf'
import './consultation'
import { $, money } from '../dom'
import { cart, change, icons, modal, photo } from './cart'
import { home } from './catalog'
import { productVideos } from './videos'
import './checkout'
import { purchaseNotices } from './purchases'
const params = new URLSearchParams(location.search)
function row(members: number[], featured: number[]) {
  const ids = products.flatMap((p, i) => p && members.includes(p.group) ? [i] : [])
  return (
    '<div class="rail">' +
    [...featured.filter((i) => ids.includes(i)), ...ids.filter((i) => !featured.includes(i))]
      .map(
        (i) =>
          `<article><a href="${productPath(products[i]!)}">${photo(i)}${escapeHTML(products[i]!.name)}</a><b>${money(products[i]!.price)}</b><button data-add="${i}">Thêm vào giỏ</button></article>`,
      )
      .join('') +
    '</div>'
  )
}
function productPage(i: number) {
  const sizes = document.querySelectorAll<HTMLInputElement>('input[name=size]')
  const selected = () => [...sizes].find((s) => s.checked)
  sizes.forEach(
    (s) =>
      (s.onchange = () => {
        const o = products[i]!.options![+s.value]
        $('.single .price').textContent = money(o.price)
        $('#sku').textContent = o.sku
      }),
  )
  for (const id of ['put', 'buy'])
    $('#' + id).onclick = () => {
      const q = $('#qty')
      if (!q.value || !q.reportValidity()) return
      const size = selected()
      change(size ? i + ':' + size.value : String(i), +q.value)
      if (id === 'buy') location.href = '/dat-hang'
      else cart()
    }
}
function landing() {
  const displays = [
    { theme: 'home', featured: [19, 14, 17, 24, 22, 26, 25, 15] },
    { theme: 'fabric', featured: [4, 6, 27, 30, 5, 7, 8, 28] },
  ]
  $('#departments').innerHTML = collections
    .map(({ name, path, members }, i) => {
      const { theme, featured } = displays[i]
      return `<section class="block"><h2>${name}</h2><a class="band band-${theme}" href="${path}"><span><b>TERY</b>${name}</span><img loading="lazy" src="/assets/tery-${theme}-products.webp" alt=""></a><div class="shelf" role="group" aria-label="${name}"><button aria-label="Trước" data-step="-1">‹</button>${row(members, featured)}<button aria-label="Sau" data-step="1">›</button></div></section>`
    })
    .join('')
  document.querySelectorAll<HTMLElement>('#departments .shelf').forEach(loopShelf)
  productVideos()
  $('#stars').innerHTML = [1, 2, 3, 4, 5]
    .map((n) => `<a href="/lien-he?review=${n}" aria-label="${n} sao">★</a>`)
    .join('')
}
if (home) landing()
const detail = document.querySelector<HTMLElement>('[data-zoom]')
if (home || detail || $('#sort')) purchaseNotices()
if (detail?.dataset.zoom) productPage(Number(detail.dataset.zoom))
if ($('#lead select[name=topic]')) {
  const form = $('#lead'),
    type = params.get('type')
  if (type === 'gift') form.querySelector<HTMLSelectElement>('[name=topic]')!.value = 'Quà tặng'
  if (params.has('review')) {
    form.querySelector<HTMLSelectElement>('[name=topic]')!.value = 'Đánh giá sản phẩm'
    const item = products[Number(params.get('item') ?? -1)]
    form.querySelector<HTMLTextAreaElement>('[name=message]')!.value = item ? item.name + ' — ' : ''
    form
      .querySelector<HTMLTextAreaElement>('[name=message]')!
      .closest('label')!
      .insertAdjacentHTML(
        'beforebegin',
        '<label>Mức độ hài lòng<select name="rating">' +
          [5, 4, 3, 2, 1].map((n) => '<option value="' + n + '">' + n + ' sao</option>').join('') +
          '</select></label>',
      )
    form.querySelector<HTMLSelectElement>('[name=rating]')!.value = item
      ? '5'
      : (params.get('review') ?? '5')
    $('.contact h1').textContent = 'Đánh giá sản phẩm'
    $('.contact h1+p').textContent =
      'Sun Vina tiếp nhận đánh giá để cải thiện sản phẩm. Thông tin của bạn sẽ được gửi riêng cho bộ phận chăm sóc khách hàng.'
  }
  form.querySelector<HTMLSelectElement>('[name=topic]')!.dispatchEvent(new Event('change'))
}
$('#top').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' })
document
  .querySelectorAll<HTMLButtonElement>('.submenu>button')
  .forEach((b) => (b.onclick = () => b.parentElement!.classList.toggle('expanded')))
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  const target = e.target
  document.querySelectorAll('.submenu.expanded').forEach((el) => {
    if (!el.contains(target) || target.closest('a')) el.classList.remove('expanded')
  })
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset
  if ('enlarge' in d) {
    const image = b.querySelector('img')!
    modal(`<img src="${escapeHTML(image.src)}" alt="${escapeHTML(image.alt)}">`, true)
  }
  if (d.zoom)
    modal('<img src="' + escapeHTML(imagePath(products[+d.zoom]!.large)) + '" alt="Tery">', true)
  if (d.record === '0')
    modal(
      '<h3>Đăng ký doanh nghiệp</h3><p>Công ty Cổ phần SUN VINA</p><p>Mã số doanh nghiệp 2301428314</p><p>Đăng ký lần đầu ngày 13/10/2026</p><p>Trụ sở tại Phố Sen, Thôn Ngọc Quan, Xã Lâm Thao, Thành phố Bắc Ninh.</p>',
    )
  if (d.record === '1')
    modal(
      '<h3>Hồ sơ năng lực Công ty Cổ phần SUN VINA</h3><p>Các trang trích từ hồ sơ giới thiệu công ty.</p><div class="documents">' +
        [32, 33, 34, 35]
          .map(
            (n) =>
              '<button data-sheet="' +
              n +
              '"><img src="/assets/b' +
              n +
              '.webp" alt="Xem hồ sơ"></button>',
          )
          .join('') +
        '</div>',
    )
})
icons()
