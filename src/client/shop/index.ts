import { escapeHTML, productPath } from '../../shared/links'
import './consultation'
import { $, money } from '../dom'
import { cart, change, icons, modal, photo } from './cart'
import { home } from './catalog'
import './checkout'
const params = new URLSearchParams(location.search)
function row(ids: number[]) {
  return (
    '<div class="rail">' +
    ids
      .filter((i) => products[i])
      .map(
        (i) =>
          `<article><a href="${productPath(products[i]!)}">${photo(i)}${escapeHTML(products[i]!.name)}</a><b>${money(products[i]!.price)}</b><button data-add="${i}">Thêm vào giỏ</button></article>`,
      )
      .join('') +
    '</div>'
  )
}
function productPage(i: number) {
  for (const id of ['put', 'buy'])
    $('#' + id).onclick = () => {
      const q = $('#qty')
      if (!q.value || !q.reportValidity()) return
      change(i, +q.value)
      if (id === 'buy') location.href = '/lien-he'
      else cart()
    }
}
function landing() {
  const about = $('.reasons')
  about.insertAdjacentHTML(
    'beforeend',
    '<div class="collage"><img src="/assets/b3.webp" alt="Sun Vina"><img src="/assets/b6.webp" alt="Giặt xả Tery"></div>',
  )
  $('#departments').innerHTML = (
    [
      ['Chăm sóc nhà cửa', 4, [19, 14, 17, 24, 22, 26, 25, 15]],
      ['Chăm sóc quần áo', 6, [4, 6, 27, 30, 5, 7, 8, 28]],
    ] as [string, number, number[]][]
  )
    .map(
      ([title, n, ids]) =>
        `<section class="block"><h2>${title}</h2><div class="band" style="--picture:url(assets/b${n}.webp)"><b>Tery</b>${title}</div><div class="shelf"><button aria-label="Trước" data-step="-1">‹</button>${row(ids)}<button aria-label="Sau" data-step="1">›</button></div></section>`,
    )
    .join('')
  $('.movies').innerHTML = ['Nước rửa chén', 'Nước lau sàn', 'Giặt xả', 'Nước xả vải', 'Nước giặt']
    .map(
      (t, i) =>
        `<article><video controls playsinline preload="none" poster="/assets/poster${i}.jpg" aria-label="${t}" src="/assets/show${i}.mp4"></video>${t} Tery</article>`,
    )
    .join('')
  $('#stars').innerHTML = [1, 2, 3, 4, 5]
    .map((n) => `<a href="/lien-he?review=${n}" aria-label="${n} sao">★</a>`)
    .join('')
}
if (home) landing()
const detail = document.querySelector<HTMLElement>('[data-zoom]')
if (detail?.dataset.zoom) productPage(Number(detail.dataset.zoom))
if ($('#lead')) {
  const form = $('#lead'),
    type = params.get('type')
  if (type === 'gift' || type === 'jobs')
    form.querySelector<HTMLSelectElement>('[name=topic]')!.value =
      type === 'gift' ? 'Quà tặng' : 'Ứng tuyển'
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
}
if ($('#lead'))
  $('#lead').querySelector<HTMLSelectElement>('[name=topic]')!.dispatchEvent(new Event('change'))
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
  if (d.step)
    b.parentElement!.querySelector('.rail')!.scrollBy({
      left: +d.step * b.parentElement!.clientWidth,
      behavior: 'smooth',
    })
  if (d.zoom) modal('<img src="/' + products[+d.zoom]!.large + '" alt="Tery">', true)
  if (d.record === '0')
    modal(
      '<h3>Đăng ký doanh nghiệp</h3><p>Công ty Cổ phần Phát triển Thương mại và Đầu tư Sun Vina</p><p>Mã số doanh nghiệp 2301428314</p><p>Đăng ký lần đầu ngày 13/10/2026</p><p>Trụ sở tại Phố Sen, Thôn Ngọc Quan, Xã Lâm Thao, Thành phố Bắc Ninh.</p>',
    )
  if (d.record === '1')
    modal(
      '<h3>Hồ sơ năng lực Sha Vina</h3><p>Các trang trích từ hồ sơ giới thiệu công ty.</p><div class="documents">' +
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
