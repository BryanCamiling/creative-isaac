// POST /api/lead: the contact form's server side, built like Alta Hub's /api functions.
// Sends the request to HubSpot (Forms API) and/or an n8n webhook, whichever is configured in the project's
// environment variables. Nothing is stored here. With neither configured it answers 503 and the page falls
// back to email, so the form never silently drops a lead.
//   HS_PORTAL_ID, HS_FORM_ID  HubSpot form to submit to
//   N8N_LEAD_WEBHOOK          n8n webhook URL (for Slack alerts, routing, follow-up)
//   LEAD_WEBHOOK_SECRET       optional, sent to n8n as x-lead-secret
//   HS_MEETINGS_URL           optional, where the visitor goes after a successful submit
const clip = (s, n) => String(s == null ? '' : s).slice(0, n)
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ ok: false })
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {})
  if (body.website) return res.status(200).json({ ok: true }) // honeypot: bots fill hidden fields
  const f = body.fields || {}
  const lead = { firstname: clip(f.firstname, 120), company: clip(f.company, 160), email: clip(f.email, 200), message: clip(f.message, 4000) }
  if (!lead.firstname || !EMAIL.test(lead.email)) return res.status(400).json({ ok: false, error: 'name and a valid email are required' })
  const page = clip(body.page, 500), title = clip(body.title, 200)

  const { HS_PORTAL_ID, HS_FORM_ID, N8N_LEAD_WEBHOOK, LEAD_WEBHOOK_SECRET, HS_MEETINGS_URL } = process.env
  const jobs = []
  if (HS_PORTAL_ID && HS_FORM_ID) jobs.push(fetch(`https://api.hsforms.com/submissions/v3/integration/submit/${HS_PORTAL_ID}/${HS_FORM_ID}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: Object.entries(lead).map(([name, value]) => ({ name, value })), context: { pageUri: page, pageName: title } }),
  }).then((r) => { if (!r.ok) throw new Error('hubspot ' + r.status) }))
  if (N8N_LEAD_WEBHOOK) jobs.push(fetch(N8N_LEAD_WEBHOOK, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(LEAD_WEBHOOK_SECRET ? { 'x-lead-secret': LEAD_WEBHOOK_SECRET } : {}) },
    body: JSON.stringify({ source: 'creative-isaac-site', ...lead, page, at: new Date().toISOString() }),
  }).then((r) => { if (!r.ok) throw new Error('n8n ' + r.status) }))
  if (!jobs.length) return res.status(503).json({ ok: false, error: 'lead destinations not configured' })

  const results = await Promise.allSettled(jobs)
  if (!results.some((r) => r.status === 'fulfilled')) return res.status(502).json({ ok: false })
  return res.status(200).json({ ok: true, next: HS_MEETINGS_URL || null })
}
