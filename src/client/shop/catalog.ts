import { groupPaths, matchesCategory, productCard, productPath } from '../../shared/links'
import { $, normalize } from '../dom'
import { cart, change, dialog, icons, modal, refresh } from './cart'
$('.close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog) dialog.close()
}
$('#menu').onclick = () => $('nav').classList.toggle('open')
$('.drop>button').onclick = () => ($('#categories').hidden = !$('#categories').hidden)
export const home = !!$('.hero')
function enableZoom(view: HTMLElement) {
  const zoom = $('.price-zoom')
  zoom.onclick = () => {
    zoom.textContent = view.classList.toggle('zoomed') ? 'Thu nhỏ' : 'Phóng to'
    view.scrollTo(0, 0)
  }
}
document.querySelectorAll<HTMLAnchorElement>('.tery-profile a[href$=".jpg"]').forEach((link) => {
  link.setAttribute('aria-haspopup', 'dialog')
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    const title = link.innerText.replace(/\s+/g, ' ').replace(/Xem bản gốc\s*$/, '').trim()
    dialog.setAttribute('aria-labelledby', 'profile-title')
    dialog.addEventListener('close', () => dialog.removeAttribute('aria-labelledby'), { once: true })
    modal(`<section class="profile-viewer">
      <h2 id="profile-title"></h2>
      <button class="price-zoom">Phóng to</button>
      <div class="price-view" tabindex="0"><img alt=""></div>
    </section>`)
    $('#profile-title').textContent = title
    const view = $('.price-view')
    const image = view.querySelector('img')!
    image.alt = title
    image.src = link.href
    enableZoom(view)
  })
})
$('.rates button')?.addEventListener('click', () => {
  modal(`<section class="price-list" aria-label="Bảng giá Sun Vina">
    <h2>Bảng giá Sun Vina</h2>
    <div class="price-controls">
      <button aria-pressed="true">Trang 1</button>
      <button aria-pressed="false">Trang 2</button>
      <button class="price-zoom">Phóng to</button>
    </div>
    <div class="price-view" tabindex="0"><img src="/assets/b14.webp" alt="Bảng giá Sun Vina trang 1"></div>
  </section>`)
  const view = $('.price-view')
  const image = view.querySelector('img')!
  const pages = document.querySelectorAll<HTMLButtonElement>('.price-controls [aria-pressed]')
  pages.forEach((button, index) => {
    button.onclick = () => {
      pages.forEach((page) => page.setAttribute('aria-pressed', String(page === button)))
      image.src = '/assets/b' + (14 + index) + '.webp'
      image.alt = 'Bảng giá Sun Vina trang ' + (index + 1)
      view.scrollTo(0, 0)
    }
  })
  enableZoom(view)
})
const category = Math.max(0, groupPaths.indexOf(location.pathname)),
  query = new URLSearchParams(location.search).get('q') || ''
let limit = home ? 8 : Infinity
export function render() {
  const list = products
    .flatMap((p, i) => (p ? [{ ...p, i }] : []))
    .filter(
      (p) =>
        matchesCategory(category, p.group) &&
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
    const p = products[Number(d.add)]
    if (p?.options?.length) location.href = productPath(p)
    else {
      change(d.add!, 1)
      cart()
    }
  }
})
if (home) {
  const slides: [number, number, string, string, string][] = [
    [
      4,
      1,
      'Nước rửa chén',
      'sinh học Tery',
      'Làm sạch dầu mỡ, dịu nhẹ với da tay. Hương chanh tươi mát cho căn bếp mỗi ngày.',
    ],
    [
      6,
      3,
      'Nước giặt xả',
      'sinh học Tery',
      'Chăm sóc từng sợi vải với hương hoa hồng, thảo mộc và nhiều lựa chọn khác.',
    ],
    [
      5,
      2,
      'Nước lau sàn',
      'sinh học Tery',
      'Để mỗi bước chân trong nhà thêm dễ chịu với hương quế và hoa lily.',
    ],
  ]
  let current = 0
  const photo = $('#photo')
  $('#zoom-banner').onclick = () => {
    const [cover, , title] = slides[current]
    modal(`<img src="/assets/cover-${cover}-900.webp" alt="${title}">`, true)
  }
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
  function slidePhoto(next: number, direction: number) {
    const picture = (index: number) => 'var(--cover-' + slides[index][0] + ')'
    photo.replaceChildren()
    if (current !== next && !reducedMotion.matches) {
      const track = document.createElement('div')
      track.className = 'banner-track'
      for (const index of [current, next]) {
        const panel = document.createElement('div')
        panel.style.setProperty('--picture', picture(index))
        panel.style.left = index === current ? '0' : direction * 100 + '%'
        track.append(panel)
      }
      photo.append(track)
      const motion = { duration: 620, easing: 'cubic-bezier(.22,.68,.24,1)' }
      track.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(' + -direction * 100 + '%)' }],
        motion,
      ).onfinish = () => track.remove()
      $('.copy').animate(
        [
          { transform: 'translateX(' + direction * 32 + 'px)', opacity: 0 },
          { transform: 'translateX(0)', opacity: 1 },
        ],
        motion,
      )
    }
    photo.style.setProperty('--picture', picture(next))
  }
  let timer: number | undefined
  let paused = false
  const dots = $('#dots')
  dots.innerHTML =
    slides.map((_, i) => `<button data-n="${i}" aria-label="Banner ${i + 1}"></button>`).join('') +
    '<button class="rotation" aria-label="Tạm dừng chuyển banner"><i data-lucide="pause"></i></button>'
  const rotation = dots.querySelector<HTMLButtonElement>('.rotation')!
  function schedule() {
    window.clearTimeout(timer)
    if (!document.hidden && !paused) timer = window.setTimeout(() => show(current + 1), 5000)
  }
  function show(n: number) {
    const next = (n + slides.length) % slides.length
    slidePhoto(next, n < current ? -1 : 1)
    current = next
    const [, g, title, line, desc] = slides[current]
    $('h1').innerHTML = title + '<span>' + line + '</span>'
    $('.copy p').textContent = desc
    $('#discover').onclick = () => (location.href = groupPaths[g])
    dots.querySelectorAll('button[data-n]').forEach((button, i) => {
      button.classList.toggle('active', i === current)
      button.setAttribute('aria-current', String(i === current))
    })
    schedule()
  }
  rotation.onclick = () => {
    paused = !paused
    rotation.setAttribute('aria-label', paused ? 'Tiếp tục chuyển banner' : 'Tạm dừng chuyển banner')
    rotation.innerHTML = paused ? '<i data-lucide="play"></i>' : '<i data-lucide="pause"></i>'
    icons()
    schedule()
  }
  dots.onclick = (e) => {
    if (e.target instanceof HTMLElement && e.target.dataset.n) show(+e.target.dataset.n)
  }
  $('.prev').onclick = () => show(current - 1)
  $('.next').onclick = () => show(current + 1)
  document.addEventListener('visibilitychange', schedule)
  show(0)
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
