import { $ } from '../dom'
import { dialog, modal } from './cart'
import { home } from './catalog'
function openConsultation() {
  modal(`<div class="promo">Sun Vina<br>Nhận tư vấn<br>sản phẩm Tery</div>
 <form id="quick"><input required maxlength="120" name="customerName" placeholder="Họ và tên *" aria-label="Họ và tên">
 <input type="tel" required maxlength="20" name="phone" placeholder="Số điện thoại *" aria-label="Số điện thoại">
 <input type="email" maxlength="200" name="email" placeholder="Email" aria-label="Email">
 <textarea rows="2" name="message" maxlength="1500" placeholder="Nội dung" aria-label="Nội dung"></textarea>
 <label><input style="width:auto" required type="checkbox" name="consent"> Tôi đồng ý để Sun Vina lưu thông tin và liên hệ tư vấn.</label><output role="status"></output>
 <button class="cta">Gửi ngay</button></form>`)
  const form = $('#quick')
  form.onsubmit = async (e) => {
    e.preventDefault()
    const btn = form.querySelector('button')!,
      out = form.querySelector('output')!
    btn.disabled = true
    out.textContent = 'Đang gửi…'
    try {
      const result = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          topic: 'Tư vấn sản phẩm',
          bag: {},
        }),
      })
      if (result.status === 400) {
        out.textContent = 'Vui lòng kiểm tra thông tin liên hệ.'
        return
      }
      if (!result.ok || !(await result.json()).received) throw Error()
      form.innerHTML = '<h3>Sun Vina đã nhận yêu cầu tư vấn. Cảm ơn bạn!</h3>'
    } catch {
      out.textContent = 'Chưa thể xác nhận yêu cầu. Vui lòng gọi 0913 534 931.'
    } finally {
      btn.disabled = false
    }
  }
}
if (home) {
  $('aside a').onclick = (e) => {
    e.preventDefault()
    openConsultation()
  }
  if (!location.search && !location.hash) {
    let touched = false
    for (const event of ['pointerdown', 'keydown', 'scroll'])
      addEventListener(event, () => (touched = true), { once: true })
    setTimeout(() => {
      if (!touched && !dialog.open && !document.hidden && !sessionStorage.sunConsult) {
        sessionStorage.sunConsult = '1'
        openConsultation()
      }
    }, 20000)
  }
}
