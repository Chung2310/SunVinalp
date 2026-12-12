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
export interface CustomerRequest<T = string> {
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
  items: Product[]
  records: CustomerRequest[]
  orderStates: string[]
  contactStates: string[]
}
export type Catalog = Array<Product | null>
export type Input = Record<string, unknown>
