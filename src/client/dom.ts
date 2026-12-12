declare global {
  const lucide: { createIcons(): void }
}
type Controls = {
  dialog: HTMLDialogElement
  '#editor': HTMLFormElement
  '#quick': HTMLFormElement
  '#lead': HTMLFormElement
  '#login form': HTMLFormElement
  'input[type=search]': HTMLInputElement
  '#filter': HTMLSelectElement
  '#sort': HTMLSelectElement
  '#qty': HTMLInputElement
  '#lead button': HTMLButtonElement
  '#erpCheck': HTMLButtonElement
  '#sync': HTMLButtonElement
}
export function $<K extends keyof Controls>(selector: K): Controls[K]
export function $(selector: string): HTMLElement
export function $(selector: string) {
  return document.querySelector<HTMLElement>(selector)!
}
export function errorText(e: unknown) {
  return e instanceof Error ? e.message : 'Không thể hoàn thành yêu cầu.'
}
export { groups, money, normalize } from '../shared/links'
