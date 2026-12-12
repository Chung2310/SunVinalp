import { ConfigError } from '../config/error'
export function parsePort(value?: string) {
  if (!value?.trim()) throw new ConfigError('Thiếu PORT trong .env')
  if (!/^[1-9][0-9]{0,4}$/.test(value) || Number(value) > 65535) {
    throw new ConfigError('PORT phải là số thập phân từ 1 đến 65535, không có số 0 ở đầu')
  }
  return Number(value)
}

export function listenError(code: string | undefined, host: string, port: number) {
  const address = host + ':' + port
  switch (code) {
    case 'EADDRINUSE':
      return 'Cổng ' + port + ' đang được sử dụng. Kiểm tra dịch vụ đang chạy hoặc đổi PORT trong .env.'
    case 'EACCES':
      return 'Không có quyền mở ' + address + '. Kiểm tra quyền hoặc đổi PORT trong .env.'
    case 'EADDRNOTAVAIL':
    case 'ENOTFOUND':
      return 'Địa chỉ không khả dụng. Kiểm tra HOST trong .env.'
    default:
      return 'Không thể mở ' + address + ' (' + (code || 'UNKNOWN') + ').'
  }
}
