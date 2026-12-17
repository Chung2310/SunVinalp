import { page, origin } from './pages'
import { acceptsGzip, sendText } from './text'
import { env } from '../config/env'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { ServerResponse } from 'node:http'
import { json } from './body'
import { storefront, upload } from '../modules/products'
import { listJobs } from '../modules/jobs'
import { publishedNews } from '../modules/news'
import { adminPage } from '../../shared/admin-paths'
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.woff2': 'font/woff2',
  '.mp4': 'video/mp4',
}
const site = origin(process.env.SITE_URL || 'http://localhost:' + env.port)
export async function serve(raw: string, res: ServerResponse) {
  const pathname = raw.split('?')[0]
  const path = adminPage(pathname) ? '/admin.html' : pathname
  if (path.startsWith('/admin')) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  if (
    !['/admin.html', '/products.js'].includes(path) &&
    !path.startsWith('/assets/') &&
    !path.startsWith('/uploads/') &&
    !/\.(js|css)$/.test(path)
  ) {
    const [catalog, jobs, news] = await Promise.all([
      storefront(),
      /^\/(index\.html|lien-he)?\/*$/.test(path) ? listJobs() : [],
      publishedNews(path),
    ])
    return page(raw, res, catalog, site, jobs, news)
  }
  if (path === '/products.js') {
    return sendText(res, mime['.js'], 'const products=' + JSON.stringify(await storefront()))
  }
  const image = upload(path)
  const file = image || path.slice(1)
  if (
    !image &&
    !/^(admin\.(css|html|js)|index\.html|lien-he\.html|style\.css|store\.css|app\.js|assets\/[\w-]+\.(mp4|webp|jpg|ttf|woff2|css|js))$/.test(
      file,
    )
  )
    return json(res, 404, {})
  const compress = /\.(js|css)$/.test(file) && acceptsGzip(res)
  const data = await readFile(image || join('dist/public', file + (compress ? '.gz' : '')))
  if (compress) res.setHeader('Content-Encoding', 'gzip')
  const cache = /\.(woff2|webp|jpg|mp4|ttf)$/.test(file) ? 'public, max-age=2592000' : 'no-cache'
  res.writeHead(200, { 'Content-Type': mime[extname(file)], 'Cache-Control': cache })
  res.end(data)
}
