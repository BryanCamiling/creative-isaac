// Vite multi-page build, the same toolchain as Alta Hub. The pages themselves are generated as plain HTML
// (generator/build.py, run by scripts/build.mjs) so every page ships fully rendered for SEO and AEO.
import { defineConfig } from 'vite'
import { readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve('site')
const pages = (dir) => readdirSync(dir).flatMap((f) => {
  const p = join(dir, f)
  return statSync(p).isDirectory() ? pages(p) : f.endsWith('.html') ? [p] : []
})

export default defineConfig({
  root,
  publicDir: resolve('public'),
  build: {
    outDir: resolve('dist'),
    emptyOutDir: true,
    rollupOptions: { input: Object.fromEntries(pages(root).map((p) => [p.slice(root.length + 1).replace(/\.html$/, ''), p])) },
  },
  logLevel: 'warn',
})
