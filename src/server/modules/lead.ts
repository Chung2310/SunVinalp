import type { Input, Catalog, Lead, Line } from '../../shared/models'
const labels = {
  topic: 'Nhu cầu',
  message: 'Lời nhắn',
  cart: 'Sản phẩm và số lượng',
  origin: 'Nguồn liên hệ',
  address: 'Địa chỉ giao hàng',
}
export function lead(data: Input, items: Catalog): { record: Lead; lines: Line[] } | undefined {
  if (
    !data ||
    data.consent !== 'on' ||
    !data.bag ||
    typeof data.bag !== 'object' ||
    Array.isArray(data.bag)
  )
    return
  const field = (name: string, max: number) =>
    typeof data[name] === 'string' && data[name].length <= max ? data[name].trim() : ''
  const customerName = field('customerName', 120),
    phone = field('phone', 20).replace(/[ .-]/g, ''),
    email = field('email', 200)
  const topic = field('topic', 60),
    message = field('message', 1500)
  if (
    !customerName ||
    !topic ||
    !/^(?:0|\+84)\d{9,10}$/.test(phone) ||
    (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  )
    return
  const rows: string[] = [],
    lines: Line[] = [],
    address = field('address', 300)
  if (
    !topic ||
    Object.keys(data.bag).length > 32 ||
    (topic === 'Đặt hàng' && !Object.keys(data.bag).length)
  )
    return
  let value = 0
  for (const [i, n] of Object.entries(data.bag)) {
    if (
      !/^(0|[1-9]\d*)$/.test(i) ||
      !items[+i]?.active ||
      typeof n !== 'number' ||
      !Number.isInteger(n) ||
      n < 1 ||
      n > 999
    )
      return
    const p = items[+i]!
    lines.push({ id: +i, name: p.name, sku: p.sku, price: p.price ?? null, qty: n })
    rows.push(n + ' × ' + p.name + (p.code ? ' (mã ' + p.code + ')' : ' (liên hệ)'))
    value += n * (p.price || 0)
  }
  const cart = rows.join('\n')
  return {
    lines,
    record: {
      customerName,
      phone,
      email,
      productOfChoice: (cart || topic).slice(0, 200),
      value,
      lastInteraction: 'Website Sun Vina · ' + topic,
      status: 'warm',
      answers: { topic, message, cart: cart.slice(0, 3000), address, origin: 'Website Sun Vina' },
      intakeFields: Object.entries(labels).map(([key, label]) => ({
        key,
        label,
        question: label,
        type: 'long_text',
        required: false,
      })),
    },
  }
}
