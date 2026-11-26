// Build step (runs before `vite build`, locally and on Vercel):
// 1. generate every page as static HTML with generator/build.py (content, JSON-LD, sitemap, llms.txt)
// 2. bundle the three.js workflow diorama with esbuild
// 3. copy GSAP, ScrollTrigger, Lenis and SplitType from npm
// 4. render app icons from the logo SVG with sharp
// 5. move everything that isn't a page into public/ for Vite
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { build } from 'esbuild'
import sharp from 'sharp'

const SITE = resolve('site'), PUB = resolve('public'), A = join(SITE, 'assets')
rmSync(SITE, { recursive: true, force: true }); rmSync(PUB, { recursive: true, force: true })

const py = ['python3', 'python'].find((p) => { try { execFileSync(p, ['--version'], { stdio: 'ignore' }); return true } catch { return false } })
if (!py) throw new Error('python3 is needed to generate the pages')
execFileSync(py, ['generator/build.py'], { stdio: 'inherit', env: { ...process.env, CI_OUT: SITE } })
rmSync(join(SITE, 'vercel.json'), { force: true }) // the project-level vercel.json is the one that counts

await build({ entryPoints: ['generator/js/diorama.src.js'], bundle: true, format: 'iife', globalName: 'CIDiorama', minify: true,
  target: 'es2020', legalComments: 'eof', outfile: join(A, 'diorama.js'), logLevel: 'warning' })

const V = join(A, 'vendor'); mkdirSync(V, { recursive: true })
for (const [from, to] of [['gsap/dist/gsap.min.js', 'gsap.min.js'], ['gsap/dist/ScrollTrigger.min.js', 'ScrollTrigger.min.js'],
  ['lenis/dist/lenis.min.js', 'lenis.min.js'], ['split-type/umd/index.min.js', 'split-type.min.js']]) cpSync(join('node_modules', from), join(V, to))

const mark = join(A, 'logo-mark.svg'), bg = { r: 247, g: 244, b: 238, alpha: 1 }
for (const s of [180, 192, 512]) {
  const logo = await sharp(mark, { density: 600 }).resize(Math.round(s * 0.72)).png().toBuffer()
  await sharp({ create: { width: s, height: s, channels: 4, background: bg } }).composite([{ input: logo, gravity: 'center' }])
    .png({ palette: true }).toFile(join(A, s === 180 ? 'apple-touch-icon.png' : `icon-${s}.png`))
}
cpSync(join(A, 'icon-512.png'), join(A, 'logo-512.png'))
// still image of the workflow diorama (shown before the 3D loads, and to visitors who ask for less motion),
// drawn as vector from the same six node positions the three.js scene uses
{
  const k = 78, cx = 500, cy = 470, P = (x, z, y = 0) => [cx + x * k + z * 6, cy + z * k * 0.42 - y * k]
  const pts = [[-3.9, -1.6], [-1.6, -1.9], [0.4, -0.7], [-0.9, 1.3], [1.6, 1.8], [3.9, 0.9]]
  const poly = (a) => a.map((q) => q.map((n) => n.toFixed(1)).join(',')).join(' ')
  const grid = []
  for (let x = -5; x <= 5.001; x += 0.5) grid.push(`<path d="M${P(x, -3.2)}L${P(x, 3.2)}"/>`)
  for (let z = -3.2; z <= 3.201; z += 0.4) grid.push(`<path d="M${P(-5, z)}L${P(5, z)}"/>`)
  const tube = 'M' + pts.map(([x, z]) => P(x, z, 0.2).map((n) => n.toFixed(1)).join(',')).join('L')
  const nodes = pts.map(([x, z], i) => ({ x, z, i })).sort((a, b) => a.z - b.z).map(({ x, z, i }) => {
    const h = 0.62 + (i % 3) * 0.16, w = 0.31, d = 0.31 * 0.42, [bx, by] = P(x, z), top = 0.28 + h
    const lit = i === 2
    return `<ellipse cx="${bx}" cy="${by - 0.14 * k}" rx="${0.7 * k}" ry="${0.7 * k * 0.42}" fill="#0f2a23" stroke="${lit ? '#E39B2D' : '#86D3B4'}" stroke-opacity=".7" stroke-width="3"/>
<polygon points="${poly([P(x - w, z - w, top), P(x + w, z - w, top), P(x + w, z + w, top), P(x - w, z + w, top)])}" fill="${lit ? '#f3c27a' : '#F7F4EE'}"/>
<polygon points="${poly([P(x - w, z + w, top), P(x + w, z + w, top), P(x + w, z + w, 0.28), P(x - w, z + w, 0.28)])}" fill="${lit ? '#E39B2D' : '#d9d3c6'}"/>`
  }).join('')
  const [gx, gy] = P(0.1, -0.3, 0.38)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">
<defs><radialGradient id="glow"><stop offset="0" stop-color="#E39B2D" stop-opacity=".55"/><stop offset="1" stop-color="#E39B2D" stop-opacity="0"/></radialGradient></defs>
<polygon points="${poly([P(-5, 3.2), P(5, 3.2), P(5, 3.2, -0.5), P(-5, 3.2, -0.5)])}" fill="#0b1f1a"/>
<path d="M${P(-5, 3.2, -0.48)}L${P(5, 3.2, -0.48)}" stroke="#E39B2D" stroke-width="3"/>
<polygon points="${poly([P(-5, -3.2), P(5, -3.2), P(5, 3.2), P(-5, 3.2)])}" fill="#16382f"/>
<g stroke="#2b6352" stroke-width="1.5">${grid.join('')}</g>
<path d="${tube}" fill="none" stroke="#86D3B4" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
${nodes}<circle cx="${gx}" cy="${gy}" r="46" fill="url(#glow)"/><circle cx="${gx}" cy="${gy}" r="13" fill="#E39B2D"/></svg>`
  mkdirSync(join(A, 'media'), { recursive: true })
  await sharp(Buffer.from(svg)).resize(1000, 1000).webp({ quality: 80, alphaQuality: 80 }).toFile(join(A, 'media', 'diorama-poster.webp'))
}
// social share card (1200x630), drawn from the logo so the repo ships no binary
const card = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><radialGradient id="g" cx=".78" cy=".4" r=".8"><stop offset="0" stop-color="#1d4a3e"/><stop offset=".5" stop-color="#0f2a23"/><stop offset="1" stop-color="#0b1f1a"/></radialGradient>
<pattern id="p" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#86D3B4" stroke-opacity=".08"/></pattern></defs>
<rect width="1200" height="630" fill="url(#g)"/><rect width="1200" height="630" fill="url(#p)"/><rect y="626" width="1200" height="4" fill="#E39B2D"/>
<g transform="translate(470 135) scale(5.6)"><path d="M43.6 18.4 A19 19 0 1 0 43.6 45.6" fill="none" stroke="#F7F4EE" stroke-width="9" stroke-linecap="round"/><rect x="47.5" y="27" width="9" height="23" rx="4.5" fill="#F7F4EE"/><circle cx="52" cy="15.5" r="5.5" fill="#E39B2D"/></g></svg>`
await sharp(Buffer.from(card)).jpeg({ quality: 82, mozjpeg: true }).toFile(join(A, 'og.jpg'))

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p] })
for (const f of walk(SITE)) {
  if (f.endsWith('.html')) continue
  const to = join(PUB, f.slice(SITE.length + 1)); mkdirSync(dirname(to), { recursive: true }); renameSync(f, to)
}
console.log('generated', walk(SITE).length, 'pages and', walk(PUB).length, 'public files')
