import { api } from './api'
import { photo } from './image'
import { errorText, $, groups, money, normalize } from '../dom'
import type { Product, CustomerRequest, Dashboard } from '../../shared/models'
const esc = (s: unknown) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const price = money

const dialog = $('dialog'),
  editor = $('#editor'),
  search = $('input[type=search]'),
  filter = $('#filter')
let data: Dashboard,
  page = 'order',
  timer: ReturnType<typeof setTimeout>
lucide.createIcons()
function notice(text: string) {
  $('#notice').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('#notice').textContent = ''), 3800)
}
function login() {
  dialog.close()
  data = { items: [], records: [], orderStates: [], contactStates: [] }
  $('#dashboard').hidden = true
  $('#login').hidden = false
  $('#rows').replaceChildren()
  $('#login input[name=username]').focus()
}
document.addEventListener('session-expired', login)
const values = (form: HTMLFormElement) => Object.fromEntries(new FormData(form))
$('#login form').onsubmit = async (e) => {
  e.preventDefault()
  const form = $('#login form')
  form.querySelector('button')!.disabled = true
  try {
    await api('login', values(form))
    form.reset()
    form.querySelector('output')!.textContent = ''
    await load()
  } catch (err) {
    form.querySelector('output')!.textContent = errorText(err)
  } finally {
    form.querySelector('button')!.disabled = false
  }
}
$('#logout').onclick = async () => {
  try {
    await api('logout', {})
    login()
  } catch (err) {
    notice(errorText(err))
  }
}
const options = (list: string[], v: string) =>
  list.map((x) => `<option ${x === v ? 'selected' : ''}>${x}</option>`).join('')
async function load() {
  data = await api<Dashboard>('data')
  $('#login').hidden = true
  $('#dashboard').hidden = false
  const orders = data.records.filter((r) => r.kind === 'order')
  $('#metrics').innerHTML = [
    ['Đơn mới', orders.filter((r) => r.status === 'Mới').length],
    ['Tổng đơn hàng', orders.length],
    ['Sản phẩm đang bán', data.items.filter((p) => p.active).length],
    ['Liên hệ mới', data.records.filter((r) => r.kind === 'contact' && r.status === 'Mới').length],
  ]
    .map(([text, n]) => `<article>${text}<b>${n}</b></article>`)
    .join('')
  switchPage(page)
}
function switchPage(target: string) {
  if (page !== target) {
    search.value = ''
    filter.value = ''
  }
  page = target
  document
    .querySelectorAll<HTMLButtonElement>('nav button')
    .forEach((b) => b.classList.toggle('active', b.dataset.page === page))
  const products = page === 'product'
  $('#new').hidden = !products
  search.placeholder = products
    ? 'Tìm theo tên hoặc mã sản phẩm'
    : 'Tìm theo mã, khách hàng, số điện thoại'
  filter.innerHTML =
    '<option value="">Tất cả trạng thái</option>' +
    options(
      products ? ['Đang bán', 'Đã ẩn'] : page === 'order' ? data.orderStates : data.contactStates,
      filter.value,
    )
  render()
}
const norm = normalize
const badge = (s: string) =>
  `<span class="pill ${s === 'Mới' ? 'wait' : ['Đã ẩn', 'Đã hủy'].includes(s) ? 'off' : ''}">${s}</span>`
const syncLabel = (r: CustomerRequest) =>
  r.sync === 'sent'
    ? 'Đã gửi ERP'
    : r.sync === 'sending'
      ? 'Đang gửi ERP'
      : r.sync === 'failed'
        ? 'Kiểm tra ERP'
        : 'Chưa gửi ERP'
const date = (r: CustomerRequest) =>
  new Date(r.created).toLocaleString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    dateStyle: 'short',
    timeStyle: 'short',
  })
function render() {
  const isProduct = page === 'product'
  const list = isProduct ? [...data.items].reverse() : data.records.filter((r) => r.kind === page)
  const headings = isProduct
    ? ['Sản phẩm', 'Danh mục', 'Giá bán', 'Trạng thái', '']
    : ['Mã và thời gian', 'Khách hàng', page === 'order' ? 'Giá trị đơn' : 'Nhu cầu', 'Trạng thái', '']
  const rows = list
    .map((r) => {
      const isProduct = 'sku' in r
      const status = isProduct ? (r.active ? 'Đang bán' : 'Đã ẩn') : r.status
      if (filter.value && filter.value !== status) return ''
      const text = isProduct
        ? [r.name, r.sku, r.code]
        : ['#SV' + r.id, r.record.customerName, r.record.phone, r.record.email, r.record.answers.cart]
      if (!norm(text.join(' ')).includes(norm(search.value.trim()))) return ''
      const cells = isProduct
        ? `<td><div class="thumb"><img src="/${r.image}" alt=""><div>${esc(r.name)}<small>${esc(r.sku)}</small></div></div></td><td>${groups[r.group]}</td><td>${price(r.price)}</td>`
        : `<td><b>#SV${r.id}</b><small>${date(r)}</small></td><td>${esc(r.record.customerName)}<small>${esc(r.record.phone)}</small></td><td>${page === 'order' ? price(r.amount) + '<small>' + (r.paid ? 'Đã thanh toán' : 'Chưa thanh toán') + '</small>' : esc(r.record.answers.topic)}</td>`
      return `<tr>${cells}<td>${badge(status)}${isProduct ? '' : '<small>' + syncLabel(r) + '</small>'}</td><td><button data-id="${r.id}">${isProduct ? 'Chỉnh sửa' : 'Chi tiết'}</button></td></tr>`
    })
    .join('')
  $('#rows').innerHTML = rows
    ? '<table><thead><tr>' +
      headings.map((t) => '<th>' + t + '</th>').join('') +
      '</tr></thead><tbody>' +
      rows +
      '</tbody></table>'
    : '<div class="empty">' +
      (list.length
        ? 'Không có kết quả phù hợp.'
        : page === 'order'
          ? 'Chưa có đơn hàng. Đơn khách gửi từ cửa hàng sẽ xuất hiện tại đây.'
          : 'Chưa có liên hệ.') +
      '</div>'
}
function openEditor(
  title: string,
  fields: string,
  save: (form: Record<string, FormDataEntryValue>) => Promise<unknown>,
) {
  $('h2').textContent = title
  editor.innerHTML =
    fields +
    '<output></output><div class="actions"><button type="button" id="cancel">Hủy</button><button class="primary">Lưu thay đổi</button></div>'
  $('#cancel').onclick = () => dialog.close()
  editor.onsubmit = async (e) => {
    e.preventDefault()
    const btn = editor.querySelector<HTMLButtonElement>('.primary')!
    btn.disabled = true
    try {
      await save(values(editor))
      dialog.close()
      await load()
      notice('Đã lưu thay đổi.')
    } catch (err) {
      editor.querySelector('output')!.textContent = errorText(err)
    } finally {
      btn.disabled = false
    }
  }
  dialog.showModal()
  dialog.scrollTop = 0
}
function product(p: Partial<Product> = { active: true, group: 1 }) {
  openEditor(
    p.id == null ? 'Thêm sản phẩm' : 'Chỉnh sửa sản phẩm',
    `
 <label>Tên sản phẩm<input required name="name" maxlength="150" value="${esc(p.name)}"></label>
 <div class="pair"><label>Mã sản phẩm<input required name="sku" maxlength="60" value="${esc(p.sku)}"></label>
 <label>Danh mục<select name="group">${options(groups.slice(1), groups[p.group ?? 1])}</select></label>
 <label>Giá bán (₫)<input type="number" min="1" max="1000000000000" name="price" placeholder="Để trống nếu cần liên hệ" value="${p.price ?? ''}"></label>
 <label>Khối lượng tịnh<input name="net" maxlength="40" value="${esc(p.net || p.weight)}"></label></div>
 <label>Mã bảng giá<input name="code" maxlength="40" value="${esc(p.code)}"></label>
 <div class="thumb">${p.image ? '<img src="/' + p.image + '" alt="">' : ''}<label>Ảnh sản phẩm<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
 <label class="inline"><input type="checkbox" name="active" ${p.active ? 'checked' : ''}>Hiển thị trên cửa hàng</label>`,
    async (d) => {
      const image = await photo(d.image)
      await api('product', {
        id: p.id,
        name: d.name,
        sku: d.sku,
        group: groups.indexOf(String(d.group)),
        price: d.price ? Number(d.price) : null,
        active: !!d.active,
        code: d.code,
        net: d.net,
        photo: image,
      })
      search.value = ''
      filter.value = ''
    },
  )
}
function request(r: CustomerRequest) {
  const order = r.kind === 'order',
    c = r.record,
    a = c.answers
  openEditor(
    (order ? 'Đơn hàng' : 'Liên hệ') + ' #SV' + r.id,
    `
 <div class="box"><b>${esc(c.customerName)}</b> · <a href="tel:${esc(c.phone)}">${esc(c.phone)}</a><small>${date(r)} · ${esc(a.topic)}</small><p>${[c.email, a.address, a.message].filter(Boolean).map(esc).join('<br>')}</p></div>
 ${r.lines.map((l) => `<div class="item">${esc(l.name)}<small>${esc(l.sku)} · ${l.qty} × ${price(l.price)}</small></div>`).join('')}
 <label>Trạng thái<select name="status">${options(r.kind === 'order' ? data.orderStates : data.contactStates, r.status)}</select></label>
 ${order ? `<label>Giá trị đơn đã chốt (₫)<input type="number" name="amount" min="0" max="1000000000000" placeholder="Chờ báo giá" value="${r.amount ?? ''}"></label><label class="inline"><input name="paid" type="checkbox" ${r.paid ? 'checked' : ''}>Đã thanh toán</label>` : ''}
 <label>Ghi chú nội bộ<textarea name="note" maxlength="2000" rows="3">${esc(r.note)}</textarea></label>
 <div class="inline"><span>${syncLabel(r)}</span>${r.sync === 'sent' ? '' : '<button type="button" id="sync">Gửi sang ERP</button>'}</div>`,
    (d) =>
      api('request', {
        id: r.id,
        status: d.status,
        note: d.note,
        amount: d.amount ? Number(d.amount) : null,
        paid: !!d.paid,
      }),
  )
  if ($('#sync'))
    $('#sync').onclick = async () => {
      const btn = $('#sync')
      btn.disabled = true
      try {
        await api('sync', { id: r.id })
        btn.parentElement!.textContent = 'Đã gửi ERP'
        r.sync = 'sent'
        render()
      } catch (err) {
        editor.querySelector('output')!.textContent = errorText(err)
        btn.disabled = false
      }
    }
}

$('#close').onclick = () => dialog.close()
$('#new').onclick = () => product()
$('#reload').onclick = () => load().catch((err) => notice(errorText(err)))
$('nav').onclick = (e) => {
  const b = e.target instanceof Element && e.target.closest('button')
  if (b) switchPage(b.dataset.page!)
}
$('#rows').onclick = (e) => {
  const b = e.target instanceof Element && e.target.closest('button')
  if (!b) return
  const id = Number(b.dataset.id)
  if (page === 'product') product(data.items.find((p) => p.id === id))
  else request(data.records.find((r) => r.id === id)!)
}
search.oninput = filter.onchange = render
load().catch((err) => {
  login()
  if (errorText(err) !== 'Vui lòng đăng nhập.') notice(errorText(err))
})

$('#erpCheck').onclick = async () => {
  const b = $('#erpCheck')
  b.disabled = true
  b.textContent = 'Đang kiểm tra…'
  try {
    notice((await api<{ message: string }>('erp-check', {})).message)
  } catch (err) {
    notice(errorText(err))
  } finally {
    b.disabled = false
    b.textContent = 'Kiểm tra ERP'
  }
}
