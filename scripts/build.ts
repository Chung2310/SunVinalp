import { build } from 'esbuild'
import { cp, mkdir } from 'node:fs/promises'
await mkdir('dist/public', { recursive: true })
await cp('public', 'dist/public', { recursive: true })
await Promise.all([
  build({
    entryPoints: { server: 'src/server/index.ts', 'seed-products': 'scripts/seed-products.ts' },
    bundle: true,
    format: 'esm',
    platform: 'node',
    packages: 'external',
    target: 'node24',
    outdir: 'dist',
    outExtension: { '.js': '.mjs' },
  }),
  build({
    entryPoints: { app: 'src/client/shop/index.ts', admin: 'src/client/admin/index.ts' },
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    minify: true,
    outdir: 'dist/public',
  }),
])
