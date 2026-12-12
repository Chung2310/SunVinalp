import { groupPaths } from '../../shared/links'
import { $ } from '../dom'

const videos = [
  { title: 'Nước rửa chén Tery', group: 1 },
  { title: 'Nước lau sàn Tery', group: 2 },
  { title: 'Nước giặt xả Tery', group: 3 },
  { title: 'Nước xả vải Tery', group: 4 },
  { title: 'Nước giặt Tery', group: 3 },
]

export function productVideos() {
  const root = $('.movies')
  root.innerHTML = `<div class="movie-feature">
    <div class="movie-stage">
      <video playsinline preload="none"></video>
      <button class="movie-start" type="button"><i data-lucide="play"></i></button>
    </div>
    <div class="movie-caption"><h3 aria-live="polite"></h3><a>Xem sản phẩm <span aria-hidden="true">→</span></a></div>
    <p class="movie-error" role="status" hidden>Chưa thể phát video. Vui lòng thử lại.</p>
  </div>
  <div class="movie-list" role="group" aria-label="Danh sách video sản phẩm">${videos
    .map(
      (v, i) => `
    <button type="button" aria-label="Phát ${v.title}">
      <span class="movie-thumb"><img loading="lazy" src="/assets/poster${i}.jpg" alt=""></span>
      <span>${v.title}<small>0:09</small></span>
      <i data-lucide="play"></i>
    </button>`,
    )
    .join('')}</div>`
  const player = root.querySelector('video')!
  const start = root.querySelector<HTMLButtonElement>('.movie-start')!
  const error = $('.movie-error')
  const buttons = root.querySelectorAll<HTMLButtonElement>('.movie-list button')
  const link = root.querySelector('a')!
  let selected = -1
  function choose(i: number) {
    selected = i
    const { title, group } = videos[i]
    player.controls = false
    player.poster = '/assets/poster' + i + '.jpg'
    player.src = '/assets/show' + i + '.mp4'
    player.setAttribute('aria-label', title)
    start.setAttribute('aria-label', 'Phát video ' + title)
    start.hidden = false
    error.hidden = true
    $('.movie-caption h3').textContent = title
    link.href = groupPaths[group]
    buttons.forEach((b, index) => b.setAttribute('aria-pressed', String(index === i)))
  }
  async function play(i: number) {
    if (selected !== i || player.error) choose(i)
    error.hidden = true
    start.hidden = true
    player.controls = true
    try {
      await player.play()
    } catch (e) {
      if (i !== selected || (e instanceof DOMException && e.name === 'AbortError')) return
      start.hidden = false
      player.controls = false
      error.hidden = false
    }
  }
  start.onclick = () => {
    void play(selected)
    player.focus({ preventScroll: true })
  }
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        void play(i)
        const rect = player.getBoundingClientRect()
        if (rect.top < 65 || rect.bottom > innerHeight)
          player.scrollIntoView({ block: 'center', behavior: 'instant' })
      }),
  )
  player.onended = () => {
    const focused = document.activeElement === player
    player.controls = false
    start.hidden = false
    player.load()
    if (focused) start.focus({ preventScroll: true })
  }
  choose(0)
}
