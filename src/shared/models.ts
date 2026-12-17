// A size or other choice sold under one product page. Its index is part of the cart key.
export interface ProductOption {
  label: string
  sku: string
  price: number | null
}
export interface Product {
  id: number
  name: string
  sku: string
  net?: string
  weight?: string
  code?: number | string
  group: number
  active: boolean
  price?: number | null
  image: string
  large: string
  options?: ProductOption[]
}
export interface Line {
  id: number
  name: string
  sku: string
  price: number | null
  qty: number
}
export interface Lead {
  customerName: string
  phone: string
  email: string
  productOfChoice: string
  value: number
  lastInteraction: string
  status: string
  answers: { topic: string; message: string; cart: string; address: string; origin: string }
  intakeFields: Array<{ key: string; label: string; question: string; type: string; required: boolean }>
}
export interface NewsPost {
  id: number
  title: string
  path: string
  image: string
  summary: string
  content: string
  active: boolean
  publishedAt?: string
}
export interface Job {
  id: number
  title: string
  location: string
  salary: string
  description: string
  active: boolean
}
export const applicationStates = [
  'Mới',
  'Đã liên hệ',
  'Phỏng vấn',
  'Trúng tuyển',
  'Không phù hợp',
  'Đã hủy',
]
export const isApplication = (r: CustomerRequest<unknown>) => r.record.answers.topic === 'Ứng tuyển'
export interface CustomerRequest<T = string> {
  cvSize?: number
  job?: Pick<Job, 'id' | 'title' | 'location'>
  id: number
  created: T
  kind: 'order' | 'contact'
  record: Lead
  lines: Line[]
  status: string
  note: string
  sync: 'pending' | 'failed' | 'sent' | 'sending'
  amount: number | null
  paid: boolean
}
export interface Dashboard {
  news: NewsPost[]
  jobs: Job[]
  items: Product[]
  records: CustomerRequest[]
  orderStates: string[]
  contactStates: string[]
}
export type Catalog = Array<Product | null>
export type Input = Record<string, unknown>
