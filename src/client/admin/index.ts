import { imagePath } from '../../shared/links'
import { adminPage, adminPaths } from '../../shared/admin-paths'
import { api } from './api'
import { photo } from './image'
import { requestPage, requestTabs } from './requests'
import { errorText, $, groups, money, normalize } from '../dom'
import {
  applicationStates,
  isApplication,
  type Job,
  type NewsPost,
  type Product,
  type CustomerRequest,
  type Dashboard,
} from '../../shared/models'
const jobStates = ['Đang tuyển', 'Đã đóng']
const newsStates = ['Đã đăng', 'Bản nháp']
const jobStatus = (j: Job) => jobStates[j.active ? 0 : 1]
const position = (r: CustomerRequest) =>
  r.job ? r.job.title + ' · ' + r.job.location : 'Ứng tuyển tự do'
function statuses(r: CustomerRequest) {
  if (isApplication(r))
    return applicationStates.includes(r.status) ? applicationStates : [...applicationStates, r.status]
  return r.kind === 'order' ? data.orderStates : data.contactStates
}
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
const jobFilter = document.createElement('select')
jobFilter.hidden = true
jobFilter.setAttribute('aria-label', 'Lọc vị trí')
jobFilter.onchange = () => render()
filter.before(jobFilter)
let data: Dashboard,
  page = 'order',
  timer: ReturnType<typeof setTimeout>
$('#request-pages').innerHTML = requestTabs
  .map(({ page, title, icon }) => `<a data-page="${page}"><i data-lucide="${icon}"></i>${title}</a>`)
  .join('')
lucide.createIcons()
const sidebar = $('#sidebar')
const pages = sidebar.querySelectorAll<HTMLAnchorElement>('a[data-page]')
pages.forEach((link) => { link.href = adminPaths[link.dataset.page!] })
const contacts = document.querySelector<HTMLDetailsElement>('#contacts')!
const compact = matchMedia('(max-width: 1000px)')
function adaptSidebar() {
  sidebar.popover = compact.matches ? 'auto' : null
}
compact.addEventListener('change', adaptSidebar)
adaptSidebar()
function closeSidebar() {
  if (sidebar.matches(':popover-open')) sidebar.hidePopover()
}
function notice(text: string) {
  $('#notice').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('#notice').textContent = ''), 3800)
}
const passwordInput = document.querySelector<HTMLInputElement>('#login-password')!
const passwordToggle = $('#toggle-password')
function showPassword(visible: boolean) {
  passwordInput.type = visible ? 'text' : 'password'
  passwordToggle.title = visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'
  passwordToggle.setAttribute('aria-label', passwordToggle.title)
}
passwordToggle.onclick = () => showPassword(passwordInput.type === 'password')
function login() {
  closeSidebar()
  showPassword(false)
  dialog.close()
  data = { items: [], jobs: [], news: [], records: [], orderStates: [], contactStates: [] }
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
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!
  showPassword(false)
  submit.disabled = true
  try {
    await api('login', values(form))
    form.reset()
    form.querySelector('output')!.textContent = ''
    await load()
  } catch (err) {
    form.querySelector('output')!.textContent = errorText(err)
  } finally {
    submit.disabled = false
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
  list.map((x) => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('')
async function load() {
  data = await api<Dashboard>('data')
  $('#login').hidden = true
  $('#dashboard').hidden = false
  const orders = data.records.filter((r) => r.kind === 'order')
  $('#metrics').innerHTML = [
    ['Đơn mới', orders.filter((r) => r.status === 'Mới').length],
    ['Tổng đơn hàng', orders.length],
    ['Sản phẩm đang bán', data.items.filter((p) => p.active).length],
    [
      'Yêu cầu mới',
      data.records.filter((r) => r.kind === 'contact' && !isApplication(r) && r.status === 'Mới').length,
    ],
  ]
    .map(([text, n]) => `<article>${text}<b>${n}</b></article>`)
    .join('')
  switchPage(adminPage(location.pathname) ?? 'order')
  if (location.pathname !== adminPaths[page])
    history.replaceState(null, '', adminPaths[page] + location.search + location.hash)
}
function switchPage(target: string) {
  if (page !== target) {
    jobFilter.value = ''
    search.value = ''
    filter.value = ''
  }
  page = target
  jobFilter.hidden = page !== 'application'
  if (!jobFilter.hidden) {
    const selected = jobFilter.value
    jobFilter.replaceChildren(
      new Option('Tất cả vị trí', ''),
      ...data.jobs.map((j) => new Option(j.title + ' · ' + j.location, String(j.id))),
    )
    jobFilter.value = selected
  }
  const inContacts = requestTabs.some((tab) => tab.page === page)
  if (inContacts) contacts.open = true
  contacts.classList.toggle('selected', inContacts)
  pages.forEach((link) => {
    const active = link.dataset.page === page
    link.classList.toggle('active', active)
    if (active) {
      link.setAttribute('aria-current', 'page')
      $('#page-title').textContent = link.textContent
      document.title = link.textContent + ' | Quản trị Sun Vina'
    } else link.removeAttribute('aria-current')
  })
  const products = page === 'product'
  const hiring = page === 'job'
  const writing = page === 'news'
  $('#new').hidden = !products && !hiring && !writing
  $('#new').textContent = writing ? '+ Thêm bài viết' : hiring ? '+ Thêm vị trí' : '+ Thêm sản phẩm'
  search.placeholder = writing
    ? 'Tìm tiêu đề hoặc mô tả'
    : hiring
      ? 'Tìm vị trí, nơi làm việc'
      : page === 'application'
        ? 'Tìm ứng viên, điện thoại, vị trí'
        : products
          ? 'Tìm theo tên hoặc mã sản phẩm'
          : page === 'order' ? 'Tìm theo mã, khách hàng, số điện thoại' : 'Tìm tên, điện thoại hoặc nội dung'
  filter.innerHTML =
    '<option value="">Tất cả trạng thái</option>' +
    options(
      writing
        ? newsStates
        : hiring
          ? jobStates
          : page === 'application'
            ? [
                ...new Set([
                  ...applicationStates,
                  ...data.records.filter(isApplication).map((r) => r.status),
                ]),
              ]
            : products
              ? ['Đang bán', 'Đã ẩn']
              : page === 'order'
                ? data.orderStates
                : data.contactStates,
      filter.value,
    )
  render()
}
const norm = normalize
function requestPreview(r: CustomerRequest) {
  const { topic, message } = r.record.answers
  const rating = page === 'review' && message.match(/^([1-5])\/5\s*[—–-]\s*/)
  const content = rating ? message.slice(rating[0].length) : message
  const score = rating ? `<b class="rating">${rating[1]}/5 ★</b>` : ''
  const label = page === 'contact' && topic !== 'Hỗ trợ khác' ? `<b>${esc(topic)}</b>` : ''
  return score + label + `<span class="request-preview">${esc(content || 'Không có lời nhắn')}</span>`
}
const badge = (s: string) =>
  `<span class="pill ${s === 'Mới' ? 'wait' : ['Bản nháp', 'Đã ẩn', 'Đã hủy', 'Đã đóng', 'Không phù hợp'].includes(s) ? 'off' : ''}">${esc(s)}</span>`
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
  if (page === 'news') {
    const rows = data.news
      .map((p) => {
        const status = newsStates[p.active ? 0 : 1]
        if (
          (filter.value && filter.value !== status) ||
          !norm(p.title + ' ' + p.summary).includes(norm(search.value.trim()))
        )
          return ''
        return `<tr><td><div class="thumb"><img src="${esc(imagePath(p.image))}" alt=""><div>${esc(p.title)}<small>${esc(p.summary.slice(0, 90))}${p.summary.length > 90 ? '…' : ''}</small></div></div></td><td>${badge(status)}</td><td>${p.active ? '<a target="_blank" rel="noopener" href="' + esc(p.path) + '">Xem bài ↗</a>' : ''}</td><td><button data-id="${p.id}">Chỉnh sửa</button></td></tr>`
      })
      .join('')
    $('#rows').innerHTML = rows
      ? '<table><thead><tr><th>Bài viết</th><th>Trạng thái</th><th></th><th></th></tr></thead><tbody>' +
        rows +
        '</tbody></table>'
      : '<div class="empty">Không có bài viết phù hợp.</div>'
    return
  }
  if (page === 'job') {
    const rows = data.jobs
      .filter(
        (j) =>
          (!filter.value || jobStatus(j) === filter.value) &&
          norm(j.title + ' ' + j.location).includes(norm(search.value.trim())),
      )
      .map((j) => {
        const count = data.records.filter((r) => r.job?.id === j.id).length
        return `<tr><td><b>${esc(j.title)}</b><small>${esc(j.location)}</small></td><td>${esc(j.salary || 'Thỏa thuận')}</td><td><button data-applicants="${j.id}">${count} ứng viên</button></td><td>${badge(jobStatus(j))}</td><td><button data-id="${j.id}">Chỉnh sửa</button></td></tr>`
      })
      .join('')
    $('#rows').innerHTML = rows
      ? '<table><thead><tr><th>Vị trí</th><th>Mức lương</th><th>Hồ sơ</th><th>Trạng thái</th><th></th></tr></thead><tbody>' +
        rows +
        '</tbody></table>'
      : '<div class="empty">' +
        (data.jobs.length
          ? 'Không có kết quả phù hợp.'
          : 'Chưa có tin tuyển dụng. Chọn Thêm vị trí để đăng tin.') +
        '</div>'
    return
  }
  const isProduct = page === 'product'
  const applicants = page === 'application'
  const list = isProduct
    ? [...data.items].reverse()
    : data.records.filter((r) => requestPage(r) === page)
  const headings = isProduct
    ? ['Sản phẩm', 'Danh mục', 'Giá bán', 'Trạng thái', '']
    : [
        'Mã và thời gian',
        applicants ? 'Ứng viên' : 'Khách hàng',
        applicants ? 'Vị trí' : page === 'order' ? 'Giá trị đơn' : page === 'review' ? 'Đánh giá' : 'Lời nhắn',
        'Trạng thái',
        '',
      ]
  const rows = list
    .map((r) => {
      const isProduct = 'sku' in r
      const status = isProduct ? (r.active ? 'Đang bán' : 'Đã ẩn') : r.status
      if (filter.value && filter.value !== status) return ''
      const text = isProduct
        ? [r.name, r.sku, r.code]
        : [
            '#SV' + r.id,
            r.record.customerName,
            r.record.phone,
            r.record.email,
            r.record.answers.cart,
            r.record.answers.topic,
            r.record.answers.message,
            applicants ? position(r) : '',
          ]
      if (applicants && !isProduct && jobFilter.value && String(r.job?.id) !== jobFilter.value) return ''
      if (!norm(text.join(' ')).includes(norm(search.value.trim()))) return ''
      const cells = isProduct
        ? `<td><div class="thumb"><img src="${esc(imagePath(r.image))}" alt=""><div>${esc(r.name)}<small>${esc(r.sku)}</small></div></div></td><td>${groups[r.group]}</td><td>${price(r.price)}</td>`
        : `<td><b>#SV${r.id}</b><small>${date(r)}</small></td><td>${esc(r.record.customerName)}<small>${esc(r.record.phone)}</small></td><td>${applicants ? esc(position(r)) : page === 'order' ? price(r.amount) + '<small>' + (r.paid ? 'Đã thanh toán' : 'Chưa thanh toán') + '</small>' : requestPreview(r)}</td>`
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
          : applicants
            ? 'Chưa có hồ sơ ứng tuyển.'
            : page === 'review' ? 'Chưa có đánh giá sản phẩm.' : 'Chưa có yêu cầu trong mục này.') +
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
 <div class="thumb">${p.image ? '<img src="' + esc(imagePath(p.image)) + '" alt="">' : ''}<label>Ảnh sản phẩm<input name="image" type="file" accept="image/jpeg,image/png,image/webp"></label></div>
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
function news(p: Partial<NewsPost> = {}) {
  openEditor(
    p.id == null ? 'Thêm bài viết' : 'Chỉnh sửa bài viết',
    `
    <label>Tiêu đề<input name="title" required maxlength="160" value="${esc(p.title)}"></label>
    <label>Mô tả ngắn<textarea name="summary" required maxlength="400" rows="3">${esc(p.summary)}</textarea></label>
    <div class="thumb"><img src="${esc(imagePath(p.image || 'assets/b4.webp'))}" alt="Ảnh bìa"><label>Ảnh bìa<input type="file" name="image" accept="image/jpeg,image/webp,image/png"></label></div>
    <label>Nội dung<textarea name="content" required maxlength="30000" rows="10">${esc(p.content)}</textarea></label>
    <label class="inline"><input name="active" type="checkbox" ${p.active ? 'checked' : ''}>Đăng công khai</label>
    <small>Bỏ chọn để lưu bản nháp hoặc ẩn bài đã đăng.</small>`,
    async (d) => {
      await api('news', {
        id: p.id,
        title: d.title,
        summary: d.summary,
        content: d.content,
        active: !!d.active,
        photo: await photo(d.image),
      })
      search.value = filter.value = ''
    },
  )
  const picker = editor.querySelector<HTMLInputElement>('[name=image]')!
  const preview = editor.querySelector('img')!
  const original = preview.src
  picker.onchange = () => {
    const file = picker.files?.[0]
    if (!file) {
      preview.src = original
      return
    }
    const url = URL.createObjectURL(file)
    preview.onload = preview.onerror = () => URL.revokeObjectURL(url)
    preview.src = url
  }
}
function job(j: Partial<Job> = { active: true }) {
  openEditor(
    j.id ? 'Chỉnh sửa tin tuyển dụng' : 'Thêm vị trí tuyển dụng',
    `
  <label>Vị trí<input name="title" required maxlength="120" value="${esc(j.title)}"></label>
  <label>Nơi làm việc<input name="location" required maxlength="100" value="${esc(j.location)}"></label>
  <label>Mức lương<input name="salary" maxlength="80" placeholder="Thỏa thuận" value="${esc(j.salary)}"></label>
  <label>Mô tả công việc, yêu cầu và quyền lợi<textarea name="description" required rows="7" maxlength="3000">${esc(j.description)}</textarea></label>
  <label class="inline"><input type="checkbox" name="active" ${j.active ? 'checked' : ''}>Đăng tin và nhận ứng tuyển</label>`,
    async (d) => {
      await api('job', { ...d, id: j.id, active: !!d.active })
      search.value = filter.value = ''
    },
  )
}
function request(r: CustomerRequest) {
  const order = r.kind === 'order',
    c = r.record,
    a = c.answers
  openEditor(
    (isApplication(r) ? 'Ứng viên' : order ? 'Đơn hàng' : a.topic) + ' #SV' + r.id,
    `
 <div class="box"><b>${esc(c.customerName)}</b> · <a href="tel:${esc(c.phone)}">${esc(c.phone)}</a><small>${date(r)} · ${esc(a.topic)}</small><p>${[c.email, a.address, a.message].filter(Boolean).map(esc).join('<br>')}</p></div>
 ${r.lines.map((l) => `<div class="item">${esc(l.name)}<small>${esc(l.sku)} · ${l.qty} × ${price(l.price)}</small></div>`).join('')}
 ${isApplication(r) ? '<b>Vị trí · ' + esc(position(r)) + '</b>' : ''}
 ${r.cvSize ? `<a href="/api/admin/cv/${r.id}" download>Tải CV (PDF · ${Math.ceil(r.cvSize / 1024)} KB)</a>` : ''}
 <label>Trạng thái<select name="status">${options(statuses(r), r.status)}</select></label>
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
$('#new').onclick = () => (page === 'news' ? news() : page === 'job' ? job() : product())
$('#reload').onclick = () => load().catch((err) => notice(errorText(err)))
function navigate(target: string) {
  if (target !== page) history.pushState(null, '', adminPaths[target])
  switchPage(target)
  closeSidebar()
  window.scrollTo(0, 0)
}
sidebar.onclick = (e) => {
  const link = e.target instanceof Element && e.target.closest<HTMLAnchorElement>('a[data-page]')
  if (!link || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  navigate(link.dataset.page!)
}
window.addEventListener('popstate', () => {
  if ($('#dashboard').hidden) return
  dialog.close()
  closeSidebar()
  switchPage(adminPage(location.pathname) ?? 'order')
})
$('#rows').onclick = (e) => {
  const b = e.target instanceof Element && e.target.closest('button')
  if (!b) return
  const id = Number(b.dataset.id)
  if (b.dataset.applicants) {
    navigate('application')
    jobFilter.value = b.dataset.applicants
    render()
    return
  }
  if (page === 'job') return job(data.jobs.find((j) => j.id === id))
  if (page === 'news') return news(data.news.find((p) => p.id === id))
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
  const label = $('#erpCheck span')
  closeSidebar()
  b.disabled = true
  label.textContent = 'Đang kiểm tra…'
  try {
    notice((await api<{ message: string }>('erp-check', {})).message)
  } catch (err) {
    notice(errorText(err))
  } finally {
    b.disabled = false
    label.textContent = 'Kiểm tra ERP'
  }
}
