import { newsPosts, nextId } from '../db/mongo'
import type { Input, NewsPost } from '../../shared/models'
import { slug } from '../../shared/links'
import { savePhoto } from '../integrations/cloudinary'

export function listNews(): Promise<NewsPost[]> {
  return newsPosts
    .find({}, { projection: { _id: 0 } })
    .sort({ id: -1 })
    .toArray()
}

export async function publishedNews(rawPath: string) {
  const path = rawPath.replace(/\/+$/, '') || '/'
  if (path.startsWith('/tin-tuc/')) {
    const post = await newsPosts.findOne({ active: true, path }, { projection: { _id: 0 } })
    return post ? [post] : []
  }
  if (!['/', '/index.html', '/tin-tuc', '/sitemap.xml'].includes(path)) return []
  return newsPosts
    .find({ active: true }, { projection: { _id: 0, content: 0 } })
    .sort({ publishedAt: -1, id: 1 })
    .limit(path === '/' ? 4 : 0)
    .toArray()
}

export async function saveNews(input: Input) {
  const { id, active } = input
  if (
    typeof active !== 'boolean' ||
    (id != null && (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 0))
  )
    return
  const field = (value: unknown, max: number) =>
    typeof value === 'string' && value.length <= max ? value.trim() : ''
  const title = field(input.title, 160),
    summary = field(input.summary, 400),
    content = field(input.content, 30000)
  if (!title || !summary || !content) return
  const old = id == null ? null : await newsPosts.findOne({ _id: id })
  if (id != null && !old) return
  const image = input.photo ? await savePhoto(input.photo, 'news') : old?.image || 'assets/b4.webp'
  if (!image) return
  const key = id ?? (await nextId(newsPosts))
  const publishedAt = old?.publishedAt ?? (active && !old?.active ? new Date().toISOString() : undefined)
  const post: NewsPost = {
    id: key,
    title,
    summary,
    content,
    active,
    image,
    path: old?.path ?? '/tin-tuc/' + (slug(title) || 'bai-viet') + '-' + key,
    ...(publishedAt ? { publishedAt } : {}),
  }
  if (id == null) await newsPosts.insertOne({ ...post, _id: key })
  else await newsPosts.updateOne({ _id: id }, { $set: post })
  return post
}
