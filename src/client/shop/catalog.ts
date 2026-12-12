import { groupPaths, productCard } from '../../shared/links'
import { $, normalize } from '../dom'
import { cart, change, dialog, icons, modal, refresh } from './cart'
$('.cart').onclick = cart
$('.close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
$('#menu').onclick = () => $('nav').classList.toggle('open')
$('.drop>button').onclick = () => ($('#categories').hidden = !$('#categories').hidden)
export const home = !!$('.hero')
const category = Math.max(0, groupPaths.indexOf(location.pathname)),
  query = new URLSearchParams(location.search).get('q') || ''
let limit = home ? 8 : Infinity
export function render() {
  const list = products
    .flatMap((p, i) => (p ? [{ ...p, i }] : []))
    .filter(
      (p) =>
        (!category || p.group === category) &&
        normalize(query)
          .split(/\s+/)
          .every((x) => normalize(p.name).includes(x)),
    )
    .sort((a, b) => Number(!!b.price) - Number(!!a.price))
  const sort = $('#sort')?.value
  if (sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'vi'))
  if (sort === 'up' || sort === 'down')
    list.sort((a, b) =>
      a.price && b.price
        ? (a.price - b.price) * (sort === 'up' ? 1 : -1)
        : Number(!!b.price) - Number(!!a.price),
    )
  $('#results').textContent = list.length
    ? list.length + ' sản phẩm' + (query ? ' cho “' + query + '”' : '')
    : 'Không tìm thấy sản phẩm. Chọn Tất cả để xem lại danh mục.'
  $('#grid').innerHTML = list.slice(0, limit).map(productCard).join('')
  $('#more').hidden = limit >= list.length
  icons()
}
document.addEventListener('click', (e) => {
  if (!(e.target instanceof Element)) return
  if (!e.target.closest('.drop>button')) $('#categories').hidden = true
  if (!e.target.closest('#menu,.drop>button,.submenu>button')) $('nav').classList.remove('open')
  if (e.target.closest('dialog a')) dialog.close()
  const b = e.target.closest('button')
  if (!b) return
  const d = b.dataset

  if ('sheet' in d) modal('<img src="/assets/b' + d.sheet + '.webp" alt="Tài liệu Sun Vina">', true)

  if ('add' in d) {
    change(Number(d.add), 1)
    cart()
  }
  if ('minus' in d || 'plus' in d) {
    change(Number(d.minus ?? d.plus), 'plus' in d ? 1 : -1)
    if (dialog.open) cart()
  }
})
if (home) {
  const slides: [number, number, string, string, string, number][] = [
    [
      4,
      1,
      'Nước rửa chén',
      'sinh học Tery',
      'Làm sạch dầu mỡ, dịu nhẹ với da tay. Hương chanh tươi mát cho căn bếp mỗi ngày.',
      81,
    ],
    [
      6,
      3,
      'Nước giặt xả',
      'sinh học Tery',
      'Chăm sóc từng sợi vải với hương hoa hồng, thảo mộc và nhiều lựa chọn khác.',
      85,
    ],
    [
      5,
      2,
      'Nước lau sàn',
      'sinh học Tery',
      'Để mỗi bước chân trong nhà thêm dễ chịu với hương quế và hoa lily.',
      87,
    ],
  ]
  let current = 0
  function show(n: number) {
    current = (n + slides.length) % slides.length
    const [id, g, title, line, desc, y] = slides[current]
    $('#photo').style.backgroundImage = 'url(assets/b' + id + '.webp)'
    $('#photo').style.backgroundPosition = 'center ' + y + '%'
    $('h1').innerHTML = title + '<span>' + line + '</span>'
    $('.copy p').textContent = desc
    $('#discover').onclick = () => (location.href = groupPaths[g])
    $('#dots').innerHTML = slides
      .map(
        (_, i) =>
          `<button class="${i === current ? 'active' : ''}" data-n="${i}" aria-label="Banner ${i + 1}"></button>`,
      )
      .join('')
  }
  $('#dots').onclick = (e) => {
    if (e.target instanceof HTMLElement && e.target.dataset.n) show(+e.target.dataset.n)
  }
  $('.prev').onclick = () => show(current - 1)
  $('.next').onclick = () => show(current + 1)
  show(0)
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
    setInterval(() => {
      if ($('.hero') && !document.hidden && !dialog.open && !$('.hero').matches(':hover,:focus-within'))
        show(current + 1)
    }, 7500)
  for (const [target, pages] of [
    ['#manual', [22, 23, 24, 25, 26, 27, 28, 29, 30, 31]],
    ['#gallery', [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 16, 17, 18, 19, 20, 21]],
  ] as const)
    $(target).innerHTML = pages
      .map(
        (i) =>
          `<button data-sheet="${i}"><img loading="lazy" alt="Mở trang catalogue ${i}" src="/assets/b${i}.webp"></button>`,
      )
      .join('')
}
if ($('#grid')) {
  $('input[type=search]').value = query
  $('#sort').onchange = render
  $('#more').onclick = () => {
    limit += 8
    render()
  }
  render()
}
refresh()
icons()
