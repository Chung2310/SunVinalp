import { page, origin } from './pages'
import { env } from '../config/env'
import { readFile } from 'node:fs/promises'
import { extname, join } from 'node:path'
import type { ServerResponse } from 'node:http'
import { json } from './body'
import { storefront, upload } from '../modules/products'
import { listJobs } from '../modules/jobs'
import { publishedNews } from '../modules/news'
const mime: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4',
}
const site = origin(process.env.SITE_URL || 'http://localhost:' + env.port)
export async function serve(raw: string, res: ServerResponse) {
  const path = raw.split('?')[0]
  if (path.startsWith('/admin')) res.setHeader('X-Robots-Tag', 'noindex, nofollow')
  if (
    !['/admin', '/admin/', '/admin.html', '/products.js'].includes(path) &&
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
    res.writeHead(200, { 'Content-Type': mime['.js'], 'Cache-Control': 'no-store' })
    return res.end('const products=' + JSON.stringify(await storefront()))
  }
  const image = upload(path)
  const file =
    image ||
    (path === '/' ? 'index.html' : ['/admin', '/admin/'].includes(path) ? 'admin.html' : path.slice(1))
  if (
    !image &&
    !/^(admin\.(css|html|js)|index\.html|lien-he\.html|style\.css|store\.css|app\.js|assets\/[\w-]+\.(mp4|webp|jpg|ttf|css|js))$/.test(
      file,
    )
  )
    return json(res, 404, {})
  const data = await readFile(image || join('dist/public', file))
  res.writeHead(200, { 'Content-Type': mime[extname(file)] })
  res.end(data)
}
