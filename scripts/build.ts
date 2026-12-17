import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, writeFile, glob } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
await mkdir('dist/public', { recursive: true })
await cp('public', 'dist/public', { recursive: true })
// Share the same asset versions across server-rendered HTML, shop and admin.
const imageVersions: Record<string, string> = {}
for await (const name of glob('*.jpg', { cwd: 'dist/public/assets' })) {
  const path = '/assets/' + name
  const bytes = await readFile('dist/public' + path)
  imageVersions[path] = createHash('sha256').update(bytes).digest('hex').slice(0, 12)
}
const define = { __IMAGE_VERSIONS__: JSON.stringify(imageVersions) }
const footer = await readFile('public/footer.html', 'utf8')
for (const page of ['index.html', 'lien-he.html']) {
  const html = await readFile('public/' + page, 'utf8')
  await writeFile('dist/public/' + page, html.replace('<!--footer-->', () => footer))
}
await Promise.all([
  build({
    entryPoints: { server: 'src/server/index.ts', 'seed-products': 'scripts/seed-products.ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    define,
    packages: 'external',
    target: 'node24',
    outdir: 'dist',
    outExtension: { '.js': '.mjs' },
  }),
  build({
    entryPoints: { app: 'src/client/shop/index.ts', admin: 'src/client/admin/index.ts' },
    bundle: true,
    platform: 'browser',
    define,
    target: 'es2022',
    minify: true,
    outdir: 'dist/public',
  }),
])
for await (const file of glob('dist/public/**/*.{css,js}')) {
  await writeFile(file + '.gz', gzipSync(await readFile(file), { level: 9 }))
}
