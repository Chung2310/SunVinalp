import { isApplication, type CustomerRequest } from '../../shared/models'

export const requestTabs = [
  { page: 'review', title: 'Đánh giá sản phẩm', icon: 'star' },
  { page: 'consultation', title: 'Tư vấn sản phẩm', icon: 'messages-square' },
  { page: 'dealer', title: 'Hợp tác đại lý', icon: 'handshake' },
  { page: 'gift', title: 'Quà tặng', icon: 'gift' },
  { page: 'contact', title: 'Hỗ trợ khác', icon: 'headset' },
]

export function requestPage(r: CustomerRequest) {
  if (r.kind === 'order') return 'order'
  if (isApplication(r)) return 'application'
  return requestTabs.find((tab) => tab.title === r.record.answers.topic)?.page ?? 'contact'
}
