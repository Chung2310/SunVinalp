export const cvLimit = 10 * 1024 * 1024
export const cvTooLarge = 'CV vượt quá 10 MB. Vui lòng chọn tệp PDF nhỏ hơn hoặc bằng 10 MB.'
export const cvUnreadable = 'Không đọc được CV. Hãy mở lại tệp hoặc xuất lại dưới dạng PDF rồi thử lại.'

export async function cvError(file: File) {
  if (file.size > cvLimit) return cvTooLarge
  if (!file.size) return 'Tệp CV đang trống. Vui lòng chọn tệp PDF có nội dung.'
  if (!/\.pdf$/i.test(file.name)) return 'Định dạng CV chưa được hỗ trợ. Vui lòng chọn tệp PDF.'
  try {
    const header = await file.slice(0, 8).text()
    const tail = await file.slice(-1024).text()
    if (!/^%PDF-\d\.\d/.test(header) || !tail.includes('%%EOF')) return cvUnreadable
  } catch {
    return cvUnreadable
  }
}
