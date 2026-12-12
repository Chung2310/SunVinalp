import { ConfigError } from '../config/error'
import type { ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import type { Product, Catalog } from '../../shared/models'
import { articles, articlePaths } from '../../shared/articles'
import {
  groupPaths,
  groups,
  productPath,
  productCard,
  escapeHTML as esc,
  categoryLinks,
  normalize,
  money,
} from '../../shared/links'
import { productHTML } from './product'

const template = readFileSync('dist/public/index.html', 'utf8')
const contact = readFileSync('dist/public/lien-he.html', 'utf8')
const sort =
  '<select aria-label="Sắp xếp" id="sort"><option value="">Thứ tự mặc định</option><option value="name">Tên A – Z</option><option value="up">Giá tăng dần</option><option value="down">Giá giảm dần</option></select>'
const news = articles
  .slice(0, 4)
  .map(
    ([title, n], i) =>
      `<a style="--picture:url(/assets/b${n}.webp)" href="${articlePaths[i]}">${esc(title)}</a>`,
  )
  .join('')
const organization = {
  '@type': 'Organization',
  name: 'Sun Vina',
  telephone: '+84913534931',
  email: 'vuthuong5@gmail.com',
}
export function origin(raw: string) {
  const u = new URL(raw)
  if (
    !['http:', 'https:'].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.pathname !== '/' ||
    u.search ||
    u.hash
  )
    throw new ConfigError('SITE_URL phải là địa chỉ gốc của website')
  return u.origin
}
export function urls(all: Product[]) {
  return ['/', '/lien-he', '/tin-tuc', ...groupPaths, ...articlePaths, ...all.map(productPath)]
}
export function page(raw: string, res: ServerResponse, catalog: Catalog, site: string) {
  const url = new URL(site + raw),
    params = url.searchParams
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const all = catalog.filter((p): p is Product => !!p)
  function reply(type: string, body: string, status = 200) {
    res.writeHead(status, { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-cache' })
    res.end(body)
  }
  const redirect = (to: string) => {
    res.writeHead(301, { Location: to })
    res.end()
  }
  if (path === '/robots.txt')
    return reply('text/plain', 'User-agent: *\nDisallow: /api/\nSitemap: ' + site + '/sitemap.xml\n')
  if (path === '/sitemap.xml')
    return reply(
      'application/xml',
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls(all)
          .map((route) => '<url><loc>' + esc(site + route) + '</loc></url>')
          .join('') +
        '</urlset>',
    )
  if (path === '/lien-he.html') return redirect('/lien-he' + url.search)
  let invalid = false
  if (path === '/' || path === '/index.html') {
    const sp = params.get('sp'),
      post = params.get('bai'),
      group = params.get('group')
    if (sp !== null || post !== null || group !== null) {
      const id = sp ?? post ?? group!
      const route = /^\d+$/.test(id)
        ? sp !== null
          ? catalog[+id]
            ? productPath(catalog[+id]!)
            : undefined
          : post !== null
            ? articlePaths[+id]
            : groupPaths[+id]
        : undefined
      for (const key of ['sp', 'bai', 'group']) params.delete(key)
      if (route) return redirect(route + url.search)
      invalid = true
    } else if (params.has('q')) return redirect('/san-pham' + url.search)
    else if (path === '/index.html') return redirect('/' + url.search)
  }
  const match = path.match(/^\/san-pham\/[a-z0-9-]+-(\d+)$/)
  const product = match ? catalog[+match[1]] : null
  const group = groupPaths.indexOf(path),
    post = articlePaths.indexOf(path)
  if (product && productPath(product) !== path) return redirect(productPath(product) + url.search)
  if (url.pathname !== path && urls(all).includes(path)) return redirect(path + url.search)
  const canonical = site + path
  let html = path === '/lien-he' ? contact : template
  let title = 'Sun Vina | Sản phẩm chăm sóc gia đình Tery'
  let description =
    'Khám phá nước giặt, nước xả vải, nước rửa chén và nước lau sàn Tery tại Sun Vina. Tư vấn mua lẻ và hợp tác đại lý tại Bắc Ninh.'
  let image = '/assets/b0.webp',
    main = '',
    status = 200,
    type = 'website'
  const schema: object[] = [{ ...organization, url: site + '/', logo: site + '/assets/logo.jpg' }]
  function crumbs(links: string[][]) {
    const list = [['Trang chủ', '/'], ...links]
    schema.push({
      '@type': 'BreadcrumbList',
      itemListElement: list.map(([name, link], i) => ({
        '@type': 'ListItem',
        name,
        position: i + 1,
        item: site + link,
      })),
    })
    return (
      '<div class="crumb">' +
      list
        .map(([name, link], i) =>
          i === list.length - 1 ? esc(name) : `<a href="${link}">${esc(name)}</a>`,
        )
        .join(' / ') +
      '</div>'
    )
  }
  const q = params.get('q')?.trim().slice(0, 120) || ''
  if (product) {
    const p = product
    image = '/' + p.large
    title = p.name + ' | Sun Vina'
    description =
      p.name +
      (p.net ? ' · ' + p.net : '') +
      '. ' +
      (p.price ? 'Giá ' + money(p.price) + '. ' : 'Liên hệ Sun Vina để nhận báo giá. ') +
      'Xem hướng dẫn sử dụng, cách bảo quản và đặt hàng tại Sun Vina.'
    main =
      '<section class="wrap page">' +
      crumbs([
        ['Sản phẩm', '/san-pham'],
        [groups[p.group], groupPaths[p.group]],
        [p.name, path],
      ]) +
      productHTML(p, all) +
      '</section>'
    type = 'product'
    schema.push({
      '@type': 'Product',
      name: p.name,
      description,
      image: site + image,
      sku: p.sku,
      url: canonical,
      category: groups[p.group],
      ...(p.price
        ? {
            offers: {
              '@type': 'Offer',
              price: p.price,
              priceCurrency: 'VND',
              url: canonical,
              seller: organization,
            },
          }
        : {}),
    })
  } else if (post >= 0) {
    const [name, n, a, b] = articles[post]
    image = '/assets/b' + n + '.webp'
    title = name + ' | Sun Vina'
    description = a.length > 162 ? a.slice(0, 158).replace(/\s+\S*$/, '') + '…' : a
    const trail =
      post < 4
        ? [
            ['Tin tức', '/tin-tuc'],
            [name, path],
          ]
        : [[name, path]]
    main = `<section class="wrap page">${crumbs(trail)}<article class="post"><h1>${esc(name)}</h1><p>${esc(a)}</p><img src="${image}" alt="${esc(name)}"><p>${esc(b)}</p><a class="cta" href="/lien-he">Liên hệ Sun Vina</a></article></section>`
    if (post < 4) {
      type = 'article'
      schema.push({
        '@type': 'Article',
        headline: name,
        description,
        image: site + image,
        author: organization,
        mainEntityOfPage: canonical,
      })
    }
  } else if (path === '/tin-tuc') {
    title = 'Tin tức và mẹo chăm sóc nhà cửa | Sun Vina'
    description = 'Mẹo giặt xả, lau sàn, rửa chén và chọn quà tặng cùng Sun Vina.'
    main = `<section class="wrap block listing">${crumbs([['Tin tức', path]])}<h1>Tin tức và mẹo hay</h1><div class="stories">${news}</div></section>`
  } else if (path === '/gio-hang') {
    title = 'Giỏ hàng | Sun Vina'
    description = 'Xem sản phẩm đã chọn và gửi đơn hàng cho Sun Vina.'
    main = `<section class="wrap basket-page">${crumbs([['Giỏ hàng', path]])}<h1>Giỏ hàng</h1><div id="basket"><noscript>Vui lòng bật JavaScript để xem giỏ hàng.</noscript></div></section>`
  } else if (path === '/lien-he') {
    title = 'Liên hệ Sun Vina | Tư vấn sản phẩm và hợp tác đại lý'
    description =
      'Gọi 0913 534 931 hoặc gửi yêu cầu tư vấn sản phẩm Tery, đặt hàng và nhận báo giá đại lý từ Sun Vina tại Bắc Ninh.'
    schema.push({ '@type': 'ContactPage', name: title, url: canonical })
  } else if ((path === '/' && !invalid) || group >= 0) {
    const home = path === '/'
    const list = all
      .filter(
        (p) =>
          (group <= 0 || p.group === group) &&
          normalize(q)
            .split(/\s+/)
            .every((s) => normalize(p.name).includes(s)),
      )
      .sort((a, b) => Number(!!b.price) - Number(!!a.price))
    const name = group > 0 ? groups[group] + ' Tery' : 'Sản phẩm Tery'
    if (!home) {
      title = (q ? 'Tìm kiếm sản phẩm' : name) + ' | Sun Vina'
      description =
        'Xem ' +
        name.toLowerCase().replace('tery', 'Tery') +
        ' tại Sun Vina. So sánh giá, hương thơm và dung tích, chọn sản phẩm phù hợp cho gia đình.'
      const trail =
        group > 0
          ? [
              ['Sản phẩm', '/san-pham'],
              [name, path],
            ]
          : [[name, path]]
      const grid = template.match(/<section id="products"[^]*?<\/section>/)![0]
      main = grid
        .replace('wrap block', 'wrap block listing')
        .replace(
          '<h2>Sản phẩm Tery</h2>',
          crumbs(trail) + '<h1>' + (q ? 'Kết quả tìm kiếm' : name) + '</h1>',
        )
      schema.push({
        '@type': 'ItemList',
        itemListElement: list.map((p, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: site + productPath(p),
          name: p.name,
        })),
      })
    } else {
      schema.push({ '@type': 'WebSite', name: 'Sun Vina', url: site + '/' })
      html = html
        .replace('<div class="stories"></div>', () => '<div class="stories">' + news + '</div>')
        .replace(
          '<div id="photo"></div>',
          '<div id="photo" style="background-image:url(/assets/b4.webp);background-position:center 81%"></div>',
        )
    }
    const grid = (s: string) =>
      s
        .replace(
          '<div id="filters"></div>',
          () => '<div id="filters">' + categoryLinks(Math.max(0, group)) + '</div>',
        )
        .replace(
          '<div id="grid"></div>',
          () =>
            sort +
            '<div id="grid">' +
            list
              .slice(0, home ? 8 : undefined)
              .map(productCard)
              .join('') +
            '</div>',
        )
        .replace(
          '<button id="more">',
          !home || list.length <= 8 ? '<button id="more" hidden>' : '<button id="more">',
        )
    if (home) html = grid(html)
    else main = grid(main)
  } else {
    status = 404
    title = 'Không tìm thấy trang | Sun Vina'
    main =
      '<section class="wrap block listing"><h1>Không tìm thấy trang</h1><a href="/san-pham" class="cta">Xem sản phẩm</a></section>'
  }
  if (main) html = html.replace(/<main[^>]*>[^]*?<\/main>/, () => '<main>' + main + '</main>')
  const noindex = status !== 200 || path === '/gio-hang' || params.has('q') || params.has('review')
  if (noindex) res.setHeader('X-Robots-Tag', 'noindex, follow')
  const meta = `<title>${esc(title)}</title>
 <meta name="description" content="${esc(description)}">
 ${status === 200 ? '<link rel="canonical" href="' + esc(canonical) + '">' : ''}
 <meta property="og:locale" content="vi_VN"><meta property="og:site_name" content="Sun Vina">
 <meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}">
 <meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">
 <meta property="og:image" content="${esc(site + image)}"><meta name="twitter:card" content="summary_large_image">
 <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': schema }).replaceAll('<', '\\u003c')}</script>`
  html = html
    .replace(/<title>[^]*?<meta name="description"[^>]*>/, () => meta)
    .replace(
      '<div id="categories" hidden></div>',
      () => '<div id="categories" hidden>' + categoryLinks() + '</div>',
    )
    .replace(/index\.html\?bai=(\d+)/g, (_, i) => articlePaths[+i])
  return reply('text/html', html, status)
}
