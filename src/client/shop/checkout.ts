import { $ } from '../dom'
import { bag, clearCart } from './cart'
import { cvError, cvTooLarge } from '../../shared/cv'

if ($('#lead')) {
  const form = $('#lead')
  const topic = form.querySelector<HTMLSelectElement | HTMLInputElement>('[name=topic]')!
  const position = form.querySelector<HTMLSelectElement>('[name=jobId]')
  const cv = form.querySelector<HTMLInputElement>('#cv')
  if (cv) {
    const remove = $('#cv-remove')
    cv.onchange = async () => {
      const file = cv.files?.[0]
      remove.hidden = !file
      $('#cv-name').textContent = file ? file.name : 'Chọn tệp CV'
      $('#cv-hint').textContent = file ? Math.ceil(file.size / 1024) + ' KB · Chọn tệp khác' : 'PDF · Tối đa 10 MB'
      $('#cv-error').textContent = ''
      const error = file && await cvError(file)
      if (cv.files?.[0] === file) {
        $('#cv-error').textContent = error || ''
        cv.setAttribute('aria-invalid', String(!!error))
      }
    }
    remove.onclick = () => {
      cv.value = ''
      cv.dispatchEvent(new Event('change'))
      cv.focus()
    }
  }
  const jobId = new URLSearchParams(location.search).get('job')
  if (position && jobId) {
    position.value = jobId
    if (!position.value) {
      position.add(new Option('Vị trí đã đóng. Chọn vị trí khác', '', true, true), 0)
      position.options[0].disabled = true
      position.setCustomValidity('Vui lòng chọn vị trí khác.')
      position.onchange = () => position.setCustomValidity('')
    }
  }
  if (topic instanceof HTMLSelectElement && location.search === '?dealer=1')
    topic.value = 'Hợp tác đại lý'
  function topicChanged() {
    const order = topic.value === 'Đặt hàng'
    const applying = topic.value === 'Ứng tuyển'
    $('#delivery').hidden = !order
    $('#lead .cta').textContent = order ? 'Gửi đơn hàng' : applying ? 'Gửi ứng tuyển' : 'Gửi yêu cầu'
    $('#selection').hidden = !['Đặt hàng', 'Tư vấn sản phẩm'].includes(topic.value)
  }
  topic.onchange = topicChanged
  topicChanged()
  form.onsubmit = async (event) => {
    event.preventDefault()
    const submit = form.querySelector<HTMLButtonElement>('button.cta')!,
      output = $('output')
    const fields = new FormData(form)
    fields.delete('cv')
    const body = { ...Object.fromEntries(fields), bag } as {
      bag: typeof bag
      topic: string
      rating?: string
      message: string
      address: string
    }
    if (body.topic === 'Đặt hàng' && !Object.keys(bag).length) {
      output.textContent = 'Vui lòng chọn sản phẩm trước khi đặt hàng.'
      return
    }
    if (body.topic !== 'Đặt hàng') body.address = ''
    if (body.rating && body.topic === 'Đánh giá sản phẩm')
      body.message = body.rating + '/5 sao — ' + body.message.slice(0, 1480)
    if (!['Đặt hàng', 'Tư vấn sản phẩm'].includes(body.topic)) body.bag = {}
    const ordered = JSON.stringify(body.bag)
    const file = cv?.files?.[0]
    const upload = file ? new FormData() : null
    submit.disabled = true
    if (cv) {
      cv.disabled = true
      $('#cv-remove').hidden = true
      $('#cv-error').textContent = ''
    }
    output.textContent = file ? 'Đang tải CV và gửi hồ sơ…' : 'Đang gửi yêu cầu…'
    const uploadError = (message: string) => {
      output.textContent = ''
      $('#cv-error').textContent = message
      $('#cv-error').scrollIntoView({ block: 'center' })
    }
    try {
      if (file && upload) {
        const error = await cvError(file)
        if (error) return uploadError(error)
        upload.append('details', JSON.stringify(body))
        upload.append('cv', file)
      }
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: upload ? {} : { 'Content-Type': 'application/json' },
        body: upload || JSON.stringify(body),
      })
      if (file && res.status === 413) return uploadError(cvTooLarge)
      if (res.status === 429) {
        output.textContent = 'Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau một phút.'
        return
      }
      if (file && res.status >= 500)
        return uploadError('Máy chủ chưa thể lưu hồ sơ và CV. Vui lòng thử lại sau.')
      const data = await res.json()
      if (file && !res.ok && data.message) return uploadError(data.message)
      if (res.status === 409) {
        output.textContent = 'Vị trí này đã ngừng tuyển. Vui lòng chọn vị trí khác.'
        return
      }
      if (res.status === 400) {
        output.textContent = 'Vui lòng kiểm tra họ tên, số điện thoại và email.'
        return
      }
      if (!res.ok || !data.received) throw Error()
      if (body.topic === 'Đặt hàng' && ordered === JSON.stringify(bag)) clearCart()
      form.innerHTML =
        '<h3>Đã nhận ' +
        (body.topic === 'Đặt hàng'
          ? 'đơn hàng'
          : body.topic === 'Ứng tuyển'
            ? 'hồ sơ ứng tuyển'
            : 'yêu cầu') +
        ' #SV' +
        data.id +
        '</h3><p>Sun Vina đã nhận được yêu cầu và sẽ liên hệ qua số điện thoại bạn cung cấp.</p><a href="/">Về trang chủ</a>'
    } catch {
      if (file) return uploadError('Không thể xác nhận CV đã được gửi. Hãy kiểm tra kết nối mạng và thử lại.')
      output.textContent = 'Chưa xác nhận được yêu cầu. Vui lòng gọi 0913 534 931 để được hỗ trợ.'
    } finally {
      submit.disabled = false
      if (cv && cv.isConnected) {
        cv.disabled = false
        $('#cv-remove').hidden = !file
      }
    }
  }
}
