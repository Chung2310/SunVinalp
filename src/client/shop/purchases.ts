import { escapeHTML, imagePath, productPath } from '../../shared/links'

type Purchase = { id: number; buyer: string }

function samplePurchases(): Purchase[] {
  const names = [
    'Chị Lan', 'Anh Minh', 'Chị Hương', 'Chị Mai', 'Anh Dũng', 'Chị Linh',
    'Chị Ngọc', 'Anh Quân', 'Chị Thảo', 'Anh Tuấn', 'Chị Hà', 'Anh Huy',
    'Chị Trang', 'Anh Nam', 'Chị Vy', 'Chị Yến', 'Anh Long', 'Chị Phương',
    'Chị Thu', 'Anh Phúc', 'Chị An', 'Chị Hoa', 'Anh Sơn', 'Chị Hạnh',
  ]
  const ids = products.flatMap((p, id) => p ? [id] : [])
  const draw = <T>(items: T[]) => items.splice(Math.floor(Math.random() * items.length), 1)[0]
  return Array.from({ length: Math.min(names.length, ids.length) }, () => ({
    id: draw(ids),
    buyer: draw(names),
  }))
}

export function purchaseNotices() {
  if (sessionStorage.hidePurchases) return
  const demo = ['127.0.0.1', 'localhost'].includes(location.hostname)
  let queue = demo ? samplePurchases() : undefined
  const stack = document.createElement('div')
  stack.className = 'purchase-stack'
  const delay = (min: number, max: number) => min + Math.random() * (max - min)
  let remaining = 0
  let timer = window.setTimeout(show, delay(2000, 5000))
  async function show() {
    if (sessionStorage.hidePurchases) return
    if (!queue && !document.hidden) {
      try {
        const response = await fetch('/api/recent-purchases')
        if (!response.ok) return
        const data: Purchase[] = await response.json()
        queue = data.filter(({ id }) => products[id])
      } catch {
        return
      }
    }
    if (!queue || document.hidden || document.querySelector('dialog[open]')) {
      timer = window.setTimeout(show, 3000)
      return
    }
    const item = queue.shift()
    if (!item) return
    if (!remaining) {
      const limit = matchMedia('(max-width: 600px), (max-height: 600px)').matches ? 2 : 3
      remaining = 1 + Math.floor(Math.random() * limit)
    }
    remaining--
    if (queue.length)
      timer = window.setTimeout(show, remaining ? delay(600, 1500) : delay(12000, 30000))
    const product = products[item.id]!
    const notice = document.createElement('div')
    notice.className = 'purchase-slot'
    notice.innerHTML = `<div><div class="purchase-notice">
      <a href="${productPath(product)}">
        <img alt="" src="${escapeHTML(imagePath(product.image))}">
        <span><small><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"><path d="M5 7h14l1 14H4L5 7Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></svg>
        <b>${escapeHTML(item.buyer)}</b> đã mua</small>
        <span class="purchase-name">${escapeHTML(product.name)}</span></span>
      </a>
      <button aria-label="Tắt thông báo mua hàng"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button>
    </div></div>`
    if (!stack.isConnected) document.body.append(stack)
    stack.append(notice)
    notice.querySelector('button')!.onclick = () => {
      stack.remove()
      clearTimeout(timer)
      sessionStorage.hidePurchases = '1'
    }
    setTimeout(() => {
      if (notice.matches(':focus-within')) {
        notice.addEventListener('focusout', (event) => {
          if (!(event.relatedTarget instanceof Node && notice.contains(event.relatedTarget))) notice.remove()
        })
        return
      }
      notice.classList.add('leaving')
      setTimeout(() => notice.remove(), 280)
    }, 6220)
  }
}
