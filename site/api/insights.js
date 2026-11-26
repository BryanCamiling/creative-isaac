// Insights (blog) for creativeisaac.co, rendered on the server so search engines and AI crawlers get full HTML.
// Posts live in the Creative ISAAC n8n data table and are read through a public, read-only webhook:
//   CI_POSTS_URL   e.g. https://ngpllc.app.n8n.cloud/webhook/ci-posts
// The page shell (header, footer, styles, scripts) comes from the static /insights/_tpl/ page the generator builds,
// so posts always match the site design. Routes (vercel.json rewrites):
//   /insights/            -> list            /insights/<slug>/  -> one post
//   /insights/<slug>/?preview=<token>  -> scheduled post preview (noindex), for the Autopilot's Hold email
//   /insights-sitemap.xml -> sitemap of published posts
const SITE = (process.env.SITE_URL || 'https://creativeisaac.co').replace(/\/$/, '')
const API = process.env.CI_POSTS_URL || ''
const esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const fmt = (iso) => { const d = new Date(iso); return isNaN(d) ? '' : d.toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) }

let tplCache = { at: 0, html: '' }
async function shell(host) {
  if (tplCache.html && Date.now() - tplCache.at < 300000) return tplCache.html
  const r = await fetch(`https://${host}/insights/_tpl/`, { signal: AbortSignal.timeout(8000) })
  if (!r.ok) throw new Error('template ' + r.status)
  tplCache = { at: Date.now(), html: await r.text() }
  return tplCache.html
}
async function api(q) {
  if (!API) return { ok: false, posts: [] }
  const r = await fetch(API + q, { signal: AbortSignal.timeout(9000) })
  if (!r.ok) return { ok: false, posts: [] }
  return r.json()
}
// Swap the template's title, description, canonical, robots, OG tags and JSON-LD, then drop the body in.
function fill(tpl, { title, desc, path, body, ld, noindex }) {
  const url = SITE + path
  let h = tpl
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${url}">`)
    .replace(/<meta name="robots" content="[^"]*">/, `<meta name="robots" content="${noindex ? 'noindex' : 'index,follow,max-image-preview:large'}">`)
    .replace(/(<meta property="og:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta name="twitter:title" content=")[^"]*/, `$1${esc(title)}`)
    .replace(/(<meta property="og:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta name="twitter:description" content=")[^"]*/, `$1${esc(desc)}`)
    .replace(/(<meta property="og:url" content=")[^"]*/, `$1${url}`)
    .replace(/<meta property="og:type" content="website">/, path === '/insights/' ? '<meta property="og:type" content="website">' : '<meta property="og:type" content="article">')
    .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`)
  return h.replace(/<!--CI_INSIGHTS-->[\s\S]*?<!--\/CI_INSIGHTS-->/, body)
}
const crumbs = (items) => '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / ' + items.map(([h, n], i) => (i < items.length - 1 ? `<a href="${h}">${esc(n)}</a>` : esc(n))).join(' / ') + '</nav>'
const ORG = { '@type': 'Organization', '@id': SITE + '/#org', name: 'Creative ISAAC', url: SITE + '/' }

function listPage(posts) {
  const cards = posts.map((p) => `<a class="card reveal ci-post-card" href="/insights/${esc(p.slug)}/"><span class="eyebrow">${esc(p.cluster || 'Insight')}</span><h2 style="font-size:1.25rem;margin:.4em 0">${esc(p.title)}</h2><p class="muted">${esc(p.excerpt || p.metaDescription)}</p><span class="muted" style="font-size:.85rem">${fmt(p.publishedAt)}</span></a>`).join('')
  const body = `<section class="page-hero"><div class="wrap">${crumbs([['/insights/', 'Insights']])}<span class="eyebrow">Insights</span><h1>Practical notes on CRM, RevOps and automation work.</h1><p class="lede">Written for heads of sales, RevOps and marketing who are deciding how to get automation done: hire, outsource or embed.</p></div></section><section><div class="wrap"><div class="ci-post-grid">${cards || '<p class="muted">The first articles are on their way.</p>'}</div></div></section>`
  const ld = { '@context': 'https://schema.org', '@graph': [ORG, { '@type': 'Blog', '@id': SITE + '/insights/#blog', url: SITE + '/insights/', name: 'Creative ISAAC Insights', publisher: { '@id': SITE + '/#org' }, blogPost: posts.slice(0, 20).map((p) => ({ '@type': 'BlogPosting', headline: p.title, url: `${SITE}/insights/${p.slug}/`, datePublished: p.publishedAt })) }, { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Insights', item: SITE + '/insights/' }] }] }
  return { title: 'Insights: CRM, RevOps and Automation | Creative ISAAC', desc: 'Practical articles on HubSpot, Salesforce, n8n, Make, ClickUp and Monday.com work, and on hiring, outsourcing or embedding automation specialists.', path: '/insights/', body, ld }
}

function postPage(p, preview) {
  let faqs = []
  try { faqs = JSON.parse(p.faqs || '[]') } catch {}
  const faqHtml = faqs.length ? `<section class="ci-faq"><h2>Frequently asked questions</h2>${faqs.map((f) => `<details><summary>${esc(f.q)}</summary><div class="answer"><p>${esc(f.a)}</p></div></details>`).join('')}</section>` : ''
  const banner = preview ? '<div class="card" style="margin-bottom:24px;border:2px solid #E39B2D"><strong>Preview.</strong> This article is scheduled and not public yet.</div>' : ''
  const body = `<article class="ci-article"><section class="page-hero"><div class="wrap">${crumbs([['/insights/', 'Insights'], [`/insights/${p.slug}/`, p.title]])}<span class="eyebrow">${esc(p.cluster || 'Insight')}</span><h1>${esc(p.title)}</h1><p class="muted">By Bryan Camiling · ${fmt(p.publishedAt || p.publishAt)}</p></div></section><section><div class="wrap ci-prose">${banner}${p.html}${faqHtml}</div></section></article>`
  const url = `${SITE}/insights/${p.slug}/`
  const graph = [ORG, { '@type': 'BlogPosting', '@id': url + '#post', mainEntityOfPage: url, headline: p.title, description: p.metaDescription, datePublished: p.publishedAt, dateModified: p.publishedAt, author: { '@type': 'Person', name: 'Bryan Camiling' }, publisher: { '@id': SITE + '/#org' }, keywords: p.keyword }, { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' }, { '@type': 'ListItem', position: 2, name: 'Insights', item: SITE + '/insights/' }, { '@type': 'ListItem', position: 3, name: p.title, item: url }] }]
  if (faqs.length) graph.push({ '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) })
  return { title: (p.metaTitle || p.title) + (/(creative isaac)/i.test(p.metaTitle || '') ? '' : ' | Creative ISAAC'), desc: p.metaDescription || p.excerpt, path: `/insights/${p.slug}/`, body, ld: { '@context': 'https://schema.org', '@graph': graph }, noindex: preview }
}

export default async function handler(req, res) {
  const q = req.query || {}
  const host = req.headers['x-forwarded-host'] || req.headers.host
  try {
    if (q.sitemap) {
      const d = await api('?list=1')
      const urls = (d.posts || []).map((p) => `<url><loc>${SITE}/insights/${esc(p.slug)}/</loc><lastmod>${String(p.publishedAt || '').slice(0, 10)}</lastmod><priority>0.7</priority></url>`).join('')
      res.setHeader('Content-Type', 'application/xml; charset=utf-8')
      res.setHeader('Cache-Control', 's-maxage=600, stale-while-revalidate=3600')
      return res.status(200).send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${SITE}/insights/</loc></url>${urls}</urlset>`)
    }
    const tpl = await shell(host)
    const slug = String(q.slug || '').replace(/[^a-z0-9-]/g, '').slice(0, 80)
    const preview = String(q.preview || '').replace(/[^a-z0-9]/gi, '').slice(0, 64)
    let pageData, status = 200
    if (!slug) {
      const d = await api('?list=1')
      pageData = listPage(d.posts || [])
    } else {
      const d = await api(`?slug=${slug}${preview ? '&t=' + preview : ''}`)
      const p = (d.posts || [])[0]
      if (!p) { status = 404; pageData = { title: 'Article not found | Creative ISAAC', desc: 'This article is not available.', path: `/insights/${slug}/`, body: `<section class="page-hero"><div class="wrap center"><span class="eyebrow">404</span><h1>That article isn’t here.</h1><p class="lede" style="margin-inline:auto"><a href="/insights/">See all insights</a></p></div></section>`, ld: { '@context': 'https://schema.org', '@graph': [ORG] }, noindex: true } }
      else pageData = postPage(p, !!(preview && p.status !== 'published'))
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    res.setHeader('Cache-Control', pageData.noindex ? 'no-store' : 's-maxage=300, stale-while-revalidate=3600')
    return res.status(status).send(fill(tpl, pageData))
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store')
    return res.status(503).send('Insights are temporarily unavailable.')
  }
}
