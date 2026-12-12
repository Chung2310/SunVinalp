import { $ } from '../dom'
import { bag, clearCart } from './cart'

if ($('#lead')) {
  const form = $('#lead')
  const topic = form.querySelector<HTMLSelectElement>('[name=topic]')!
  const position = form.querySelector<HTMLSelectElement>('[name=jobId]')!
  const jobId = new URLSearchParams(location.search).get('job')
  if (jobId) {
    position.value = jobId
    if (!position.value) {
      position.add(new Option('Vị trí đã đóng. Chọn vị trí khác', '', true, true), 0)
      position.options[0].disabled = true
    }
  }
  if (Object.keys(bag).length) topic.value = 'Đặt hàng'
  if (location.search === '?dealer=1') topic.value = 'Hợp tác đại lý'
  function topicChanged() {
    const order = topic.value === 'Đặt hàng'
    const applying = topic.value === 'Ứng tuyển'
    $('#position').hidden = position.disabled = !applying
    if (applying && position.selectedIndex === 0 && position.options[0].disabled)
      position.setCustomValidity('Vui lòng chọn vị trí khác.')
    else position.setCustomValidity('')
    position.onchange = () => position.setCustomValidity('')
    if (!location.search.includes('review=')) {
      $('.contact h1').textContent = applying ? 'Ứng tuyển tại Sun Vina' : 'Liên hệ tư vấn'
      $('.contact h1+p').textContent = applying
        ? 'Chọn vị trí và giới thiệu ngắn gọn về kinh nghiệm của bạn trong phần lời nhắn.'
        : 'Để lại thông tin để Sun Vina gọi lại tư vấn sản phẩm, báo giá hoặc trao đổi về hợp tác đại lý.'
    }
    $('#delivery').hidden = !order
    $('#lead button').textContent = order ? 'Gửi đơn hàng' : applying ? 'Gửi ứng tuyển' : 'Gửi yêu cầu'
    $('#selection').hidden = !['Đặt hàng', 'Tư vấn sản phẩm'].includes(topic.value)
  }
  topic.onchange = topicChanged
  topicChanged()
  form.onsubmit = async (event) => {
    event.preventDefault()
    const submit = $('#lead button'),
      output = $('output')
    const body = { ...Object.fromEntries(new FormData(form)), bag } as {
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
    submit.disabled = true
    output.textContent = 'Đang gửi yêu cầu…'
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await res.json()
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
      output.textContent = 'Chưa xác nhận được yêu cầu. Vui lòng gọi 0913 534 931 để được hỗ trợ.'
    } finally {
      submit.disabled = false
    }
  }
}
