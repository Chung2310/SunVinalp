export function loopShelf(shelf: HTMLElement) {
  const rail = shelf.querySelector<HTMLElement>('.rail')!
  const buttons = shelf.querySelectorAll<HTMLButtonElement>('[data-step]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false
  let touching = false
  let timer = 0
  let settle = 0
  let frame = 0
  function stride() {
    return rail.children[1].getBoundingClientRect().left - rail.children[0].getBoundingClientRect().left
  }
  // Reuse offscreen cards at either end, preserving the visible card and native swipe.
  function wrap() {
    const max = rail.scrollWidth - rail.clientWidth
    if (rail.children.length < 2 || max <= 1 || touching || rail.contains(document.activeElement)) return
    const step = stride()
    if (max < step * 2 - 1) return
    if (rail.scrollLeft <= 1) {
      rail.prepend(rail.lastElementChild!)
      rail.scrollLeft = step
    } else if (rail.scrollLeft >= max - 1) {
      rail.append(rail.firstElementChild!)
      rail.scrollLeft = max - step
    }
  }
  function schedule() {
    clearTimeout(timer)
    if (!visible || touching || frame || document.hidden || rail.scrollWidth <= rail.clientWidth) return
    timer = window.setTimeout(() => {
      if (shelf.querySelector(':focus-visible') || shelf.matches(':active') || document.querySelector('dialog[open]')) schedule()
      else move(1)
    }, 2500)
  }
  function stopSlide() {
    cancelAnimationFrame(frame)
    frame = 0
    rail.style.removeProperty('scroll-snap-type')
  }
  function move(direction: number) {
    if (frame || touching || rail.children.length < 2) return
    clearTimeout(timer)
    clearTimeout(settle)
    wrap()
    const step = stride()
    const from = rail.scrollLeft
    const to = (Math.round(from / step) + direction) * step
    const duration = reduced.matches ? 500 : 780
    // Let intermediate frames move freely, then restore native snapping for swipes.
    rail.style.scrollSnapType = 'none'
    let start: number | undefined
    function slide(now: number) {
      start ??= now
      const t = Math.min(1, (now - start) / duration)
      const progress = (1 - Math.cos(Math.PI * t)) / 2
      rail.scrollLeft = from + (to - from) * progress
      if (t < 1) frame = requestAnimationFrame(slide)
      else {
        stopSlide()
        wrap()
        schedule()
      }
    }
    frame = requestAnimationFrame(slide)
  }
  buttons.forEach((button) => {
    button.onclick = () => move(Number(button.dataset.step))
  })
  rail.addEventListener('scroll', () => {
    if (frame) return
    clearTimeout(timer)
    clearTimeout(settle)
    settle = window.setTimeout(() => {
      wrap()
      schedule()
    }, 120)
  }, { passive: true })
  rail.addEventListener('touchstart', () => {
    touching = true
    clearTimeout(timer)
    stopSlide()
  }, { passive: true })
  rail.addEventListener('wheel', (event) => {
    if (frame && (event.deltaX || event.shiftKey)) {
      stopSlide()
      schedule()
    }
  }, { passive: true })
  function release() {
    touching = false
    schedule()
  }
  rail.addEventListener('touchend', release)
  rail.addEventListener('touchcancel', release)
  document.addEventListener('visibilitychange', schedule)
  reduced.addEventListener('change', schedule)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    schedule()
  }).observe(shelf)
  new ResizeObserver(() => {
    if (frame) stopSlide()
    buttons.forEach((button) => { button.hidden = rail.scrollWidth <= rail.clientWidth })
    if (rail.children.length > 1) wrap()
    schedule()
  }).observe(rail)
}
