export const adminPaths: Record<string, string> = {
  order: '/admin/don-hang',
  product: '/admin/san-pham',
  review: '/admin/lien-he/danh-gia-san-pham',
  consultation: '/admin/lien-he/tu-van-san-pham',
  dealer: '/admin/lien-he/hop-tac-dai-ly',
  gift: '/admin/lien-he/qua-tang',
  contact: '/admin/lien-he/ho-tro-khac',
  news: '/admin/tin-tuc',
  job: '/admin/tuyen-dung',
  application: '/admin/ung-vien',
}

export function adminPage(path: string) {
  const route = path.replace(/\/$/, '')
  if (route === '/admin' || route === '/admin.html') return 'order'
  if (route === '/admin/lien-he') return 'review'
  return Object.keys(adminPaths).find((page) => adminPaths[page] === route)
}
