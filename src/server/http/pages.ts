import { ConfigError } from '../config/error'
import { sendText } from './text'
import type { ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import type { Product, Catalog, Job, NewsPost } from '../../shared/models'
import { articles, articlePaths } from '../../shared/articles'
import {
  groupBrand,
  groupPaths,
  groups,
  productPath,
  productCard,
  escapeHTML as esc,
  imagePath,
  categoryLinks,
  categoryNames,
  matchesCategory,
  normalize,
  money,
} from '../../shared/links'
import { productHTML } from './product'

const template = readFileSync('dist/public/index.html', 'utf8')
const contact = readFileSync('dist/public/lien-he.html', 'utf8')
const sort =
  '<select aria-label="Sắp xếp" id="sort"><option value="">Thứ tự mặc định</option><option value="name">Tên A – Z</option><option value="up">Giá tăng dần</option><option value="down">Giá giảm dần</option></select>'
function openings(jobs: Job[]) {
  const rows = jobs.map(
    (job, index) => `
    <details class="opening"${index === 0 ? ' open' : ''}>
      <summary>
        <b>${esc(job.title)}</b>
        <span><i data-lucide="map-pin" aria-hidden="true"></i>${esc(job.location)}</span>
        <span><i data-lucide="wallet" aria-hidden="true"></i>${esc(job.salary || 'Lương thỏa thuận')}</span>
        <i class="job-toggle" data-lucide="chevron-down" aria-hidden="true"></i>
      </summary>
      <div class="job-body">
        <p>${esc(job.description)}</p>
        <a class="cta" href="/lien-he?type=jobs&amp;job=${job.id}" aria-label="Ứng tuyển ngay – ${esc(job.title)}">Ứng tuyển ngay <i data-lucide="arrow-right" aria-hidden="true"></i></a>
      </div>
    </details>`,
  )
  return `<div class="job-list">${rows.join('')}</div>`
}
function published(post: NewsPost) {
  if (!post.publishedAt) return ''
  const date = new Date(post.publishedAt).toLocaleDateString('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
  return `<time datetime="${esc(post.publishedAt)}">${date}</time>`
}
function stories(posts: NewsPost[], lazy = false) {
  if (!posts.length) return '<p>Chưa có bài viết.</p>'
  const entry = (p: NewsPost, i: number) => `<a class="news-link" href="${esc(p.path)}">
    <div class="news-cover"><img src="${esc(imagePath(p.image))}" alt="" ${lazy || i ? 'loading="lazy"' : ''}></div>
    <div class="news-copy">${published(p)}<h3>${esc(p.title)}</h3>
    ${i === 0 || i >= 4 ? '<p>' + esc(p.summary) + '</p>' : ''}
    ${i === 0 ? '<span>Đọc tiếp <span aria-hidden="true">→</span></span>' : ''}</div></a>`
  return (
    '<div class="news-top">' +
    entry(posts[0], 0) +
    (posts.length > 1
      ? '<div class="news-side">' +
        posts
          .slice(1, 4)
          .map((p, i) => entry(p, i + 1))
          .join('') +
        '</div>'
      : '') +
    '</div>' +
    (posts.length > 4
      ? '<div class="news-archive">' +
        posts
          .slice(4)
          .map((p, i) => entry(p, i + 4))
          .join('') +
        '</div>'
      : '')
  )
}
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
export function urls(all: Product[], posts: NewsPost[]) {
  return [
    '/',
    '/lien-he',
    '/tin-tuc',
    ...groupPaths,
    ...posts.map((p) => p.path),
    ...articlePaths.slice(4),
    ...all.map(productPath),
  ]
}
export function page(
  raw: string,
  res: ServerResponse,
  catalog: Catalog,
  site: string,
  jobs: Job[] = [],
  posts: NewsPost[] = [],
) {
  const url = new URL(site + raw),
    params = url.searchParams
  const path = url.pathname.replace(/\/+$/, '') || '/'
  const all = catalog.filter((p): p is Product => !!p)
  function reply(type: string, body: string, status = 200) {
    sendText(res, type + '; charset=utf-8', body, status)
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
        urls(all, posts)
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
  const story = posts.find((p) => p.path === path)
  if (url.pathname !== path && urls(all, posts).includes(path)) return redirect(path + url.search)
  const canonical = site + path
  const checkout = path === '/dat-hang'
  let html = path === '/lien-he' || checkout ? contact : template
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
    const prices = (p.options ?? []).flatMap((o) => (o.price ? [o.price] : []))
    image = imagePath(p.large)
    title = p.name + ' | Sun Vina'
    description =
      p.name +
      (p.net ? ' · ' + p.net : '') +
      '. ' +
      (prices.length > 1
        ? 'Giá ' + money(Math.min(...prices)) + ' – ' + money(Math.max(...prices)) + '. '
        : p.price
          ? 'Giá ' + money(p.price) + '. '
          : 'Liên hệ Sun Vina để nhận báo giá. ') +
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
      image: new URL(image, site).href,
      sku: p.sku,
      url: canonical,
      category: groups[p.group],
      ...(prices.length > 1
        ? {
            offers: {
              '@type': 'AggregateOffer',
              lowPrice: Math.min(...prices),
              highPrice: Math.max(...prices),
              offerCount: prices.length,
              priceCurrency: 'VND',
              url: canonical,
              seller: organization,
            },
          }
        : p.price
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
  } else if (story || post >= 4) {
    const [name, n, a, b] = story
      ? ([story.title, 0, story.summary, story.content] as const)
      : articles[post]
    image = story ? imagePath(story.image) : '/assets/b' + n + '.webp'
    title = name + ' | Sun Vina'
    description = a.length > 162 ? a.slice(0, 158).replace(/\s+\S*$/, '') + '…' : a
    const trail = story
      ? [
          ['Tin tức', '/tin-tuc'],
          [name, path],
        ]
      : [[name, path]]
    main = `<section class="wrap page${story ? ' news-detail' : ''}">${crumbs(trail)}<article class="post"><h1>${esc(name)}</h1>${story ? published(story) : ''}<p>${esc(a)}</p><button data-enlarge aria-label="Phóng to ảnh bài viết"><img src="${esc(image)}" alt="${esc(name)}"></button><p>${esc(b)}</p>${story ? '<a href="/tin-tuc" class="news-back">← Xem tất cả tin tức</a>' : ''}<a class="cta" href="/lien-he">Liên hệ Sun Vina</a></article></section>`
    if (story) {
      type = 'article'
      schema.push({
        '@type': 'Article',
        headline: name,
        datePublished: story.publishedAt,
        description,
        image: new URL(image, site).href,
        author: organization,
        mainEntityOfPage: canonical,
      })
    }
  } else if (path === '/tin-tuc') {
    title = 'Tin tức và mẹo chăm sóc nhà cửa | Sun Vina'
    description = 'Mẹo giặt xả, lau sàn, rửa chén và chọn quà tặng cùng Sun Vina.'
    main = `<section class="wrap page news-list">${crumbs([['Tin tức', path]])}<h1>Tin tức và mẹo hay</h1><div class="stories">${stories(posts)}</div></section>`
  } else if (path === '/gio-hang') {
    title = 'Giỏ hàng | Sun Vina'
    description = 'Xem sản phẩm đã chọn và gửi đơn hàng cho Sun Vina.'
    main = `<section class="wrap basket-page">${crumbs([['Giỏ hàng', path]])}<h1>Giỏ hàng</h1><div id="basket"><noscript>Vui lòng bật JavaScript để xem giỏ hàng.</noscript></div></section>`
  } else if (checkout || path === '/lien-he') {
    const applying = !checkout && params.get('type') === 'jobs'
    const heading = checkout ? 'Đặt hàng' : applying ? 'Ứng tuyển tại Sun Vina' : 'Liên hệ tư vấn'
    title =
      checkout || applying
        ? heading + ' | Sun Vina'
        : 'Liên hệ Sun Vina | Tư vấn sản phẩm và hợp tác đại lý'
    description = checkout
      ? 'Kiểm tra sản phẩm và điền thông tin nhận hàng để Sun Vina xác nhận đơn.'
      : applying
        ? 'Chọn vị trí bạn quan tâm và giới thiệu ngắn gọn về kinh nghiệm của bạn. Bạn có thể đính kèm CV để Sun Vina hiểu thêm về bạn.'
        : 'Gọi 0913 534 931 hoặc gửi yêu cầu tư vấn sản phẩm Tery, đặt hàng và nhận báo giá đại lý từ Sun Vina tại Bắc Ninh.'
    const fields = checkout
      ? '<input type="hidden" name="topic" value="Đặt hàng">'
      : applying
        ? `<input type="hidden" name="topic" value="Ứng tuyển"><label id="position">Vị trí ứng tuyển<select name="jobId"><option value="">Ứng tuyển tự do</option>${jobs.map((j) => `<option value="${j.id}">${esc(j.title)} · ${esc(j.location)}</option>`).join('')}</select></label>`
        : '<label>Nhu cầu<select name="topic"><option>Tư vấn sản phẩm</option><option>Đặt hàng</option><option>Hợp tác đại lý</option><option>Quà tặng</option><option>Đánh giá sản phẩm</option><option>Hỗ trợ khác</option></select></label>'
    const cvField = `<div class="cv-field">
      <label for="cv">CV của bạn <span>(không bắt buộc)</span></label>
      <div class="cv-picker">
        <i data-lucide="upload" aria-hidden="true"></i>
        <div><b id="cv-name">Chọn tệp CV</b><small id="cv-hint">PDF · Tối đa 10 MB</small></div>
        <input id="cv" type="file" name="cv" accept=".pdf,application/pdf" aria-describedby="cv-hint cv-error">
      </div>
      <button type="button" id="cv-remove" hidden>Bỏ tệp</button>
      <div id="cv-error" role="alert"></div>
    </div>`
    html = html
      .replace('<main class="tint">', checkout ? '<main class="tint">' : `<main class="tint inquiry${applying ? ' careers' : ''}">`)
      .replace('<!--form-intro-->', `<h1>${heading}</h1><p>${description}</p>`)
      .replace(
        '<!--product-link-->',
        applying ? '' : '<p><a href="/san-pham">Chọn thêm sản phẩm →</a></p>',
      )
      .replace('{{deliveryState}}', checkout ? '' : 'hidden')
      .replace('{{submitLabel}}', checkout ? 'Gửi đơn hàng' : applying ? 'Gửi ứng tuyển' : 'Gửi yêu cầu')
      .replace(
        '{{messageHint}}',
        checkout
          ? 'Ghi chú giao hàng (nếu có)'
          : applying
            ? 'Giới thiệu kinh nghiệm của bạn'
            : 'Sản phẩm, khu vực giao hàng hoặc câu hỏi của bạn',
      )
      .replace('<!--topic-fields-->', () => fields + (applying ? cvField : ''))
    if (!checkout) schema.push({ '@type': 'ContactPage', name: title, url: canonical })
  } else if ((path === '/' && !invalid) || group >= 0) {
    const home = path === '/'
    const list = all
      .filter(
        (p) =>
          matchesCategory(group, p.group) &&
          normalize(q)
            .split(/\s+/)
            .every((s) => normalize(p.name).includes(s)),
      )
      .sort((a, b) => Number(!!b.price) - Number(!!a.price))
    const name = group > 0 ? categoryNames[group] + ' ' + groupBrand(group) : 'Sản phẩm Tery'
    if (!home) {
      title = (q ? 'Tìm kiếm sản phẩm' : name) + ' | Sun Vina'
      description =
        'Xem ' +
        name.toLowerCase().replace(groupBrand(group).toLowerCase(), groupBrand(group)) +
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
      if (jobs.length)
        html = html.replace(
          /(<section id="jobs"[^>]*><h2>[^<]*<\/h2>)[^]*?<\/section>/,
          (_, heading) => heading + openings(jobs) + '</section>',
        )
      html = html
        .replace(
          '<div class="stories"></div>',
          () =>
            '<div class="stories">' +
            stories(posts.slice(0, 4), true) +
            '</div><a class="all-news" href="/tin-tuc">Xem tất cả tin tức →</a>',
        )
        .replace(
          '<title>',
          '<link rel="preload" as="image" fetchpriority="high" media="(max-width: 540px)" href="/assets/cover-4-540.webp"><link rel="preload" as="image" fetchpriority="high" media="(width > 540px)" href="/assets/cover-4-900.webp"><title>',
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
  const noindex =
    status !== 200 || checkout || path === '/gio-hang' || params.has('q') || params.has('review')
  if (noindex) res.setHeader('X-Robots-Tag', 'noindex, follow')
  const meta = `<title>${esc(title)}</title>
 <meta name="description" content="${esc(description)}">
 ${status === 200 ? '<link rel="canonical" href="' + esc(canonical) + '">' : ''}
 <meta property="og:locale" content="vi_VN"><meta property="og:site_name" content="Sun Vina">
 <meta property="og:type" content="${type}"><meta property="og:title" content="${esc(title)}">
 <meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${esc(canonical)}">
 <meta property="og:image" content="${esc(new URL(image, site).href)}"><meta name="twitter:card" content="summary_large_image">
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
