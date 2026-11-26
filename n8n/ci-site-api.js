import { workflow, trigger, node, ifElse, expr } from '@n8n/workflow-sdk';

const n0 = trigger({ "type": "n8n-nodes-base.webhook", "version": 2.2, "config": { "name": "Posts Feed", "parameters": { "httpMethod": "GET", "path": "ci-posts", "responseMode": "responseNode", "options": {  } } } });

const n1 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Load Posts", "executeOnce": true, "alwaysOutputData": true, "parameters": { "resource": "row", "operation": "get", "dataTableId": { "__rl": true, "mode": "id", "value": "cbQraCzHbqUjCtyv" }, "returnAll": true } } });

const n2 = node({ "type": "n8n-nodes-base.code", "version": 2, "config": { "name": "Select Posts", "parameters": { "jsCode": "const q = ($('Posts Feed').first().json || {}).query || {};\nconst rows = $input.all().map(i => i.json).filter(r => r && r.slug);\nconst pub = r => ({ slug: r.slug, title: r.title, metaTitle: r.metaTitle, metaDescription: r.metaDescription, excerpt: r.excerpt, keyword: r.keyword, cluster: r.cluster, publishedAt: r.publishedAt, publishAt: r.publishAt, status: r.status });\nlet posts = [];\nif (q.slug) {\n  const slug = String(q.slug).replace(/[^a-z0-9-]/g, '');\n  const r = rows.find(x => x.slug === slug && (x.status === 'published' || (q.t && x.holdToken && q.t === x.holdToken && ['scheduled', 'held'].includes(x.status))));\n  if (r) posts = [{ ...pub(r), html: r.html, faqs: r.faqs }];\n} else {\n  posts = rows.filter(r => r.status === 'published').sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).map(pub);\n}\nreturn [{ json: { ok: true, posts } }];" } } });

const n3 = node({ "type": "n8n-nodes-base.respondToWebhook", "version": 1.5, "config": { "name": "Return Posts", "parameters": { "respondWith": "json", "responseBody": expr("{{ JSON.stringify($json) }}"), "options": { "responseHeaders": { "entries": [{ "name": "Cache-Control", "value": "public, max-age=60" }] } } } } });

const n4 = trigger({ "type": "n8n-nodes-base.webhook", "version": 2.2, "config": { "name": "Lead In", "parameters": { "httpMethod": "POST", "path": "ci-lead", "responseMode": "responseNode", "options": {  } } } });

const n5 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Lead Settings", "executeOnce": true, "alwaysOutputData": true, "parameters": { "resource": "row", "operation": "get", "dataTableId": { "__rl": true, "mode": "id", "value": "Rwm8OS0fHH6aaCOs" }, "returnAll": true } } });

const n6 = node({ "type": "n8n-nodes-base.code", "version": 2, "config": { "name": "Check Lead", "parameters": { "jsCode": "const req = $('Lead In').first().json || {};\nconst s = {}; for (const i of $('Lead Settings').all()) { const r = i.json || {}; if (r.key) s[r.key] = String(r.value ?? ''); }\nconst b = req.body || {};\nconst ok = !!s.leadSecret && String((req.headers || {})['x-lead-secret'] || '') === s.leadSecret;\nconst c = (v, n) => String(v == null ? '' : v).slice(0, n);\nreturn [{ json: { ok, name: c(b.firstname, 120), company: c(b.company, 160), email: c(b.email, 200), message: c(b.message, 4000), page: c(b.page, 500), source: c(b.source || 'website', 60), status: 'new', notify: s.notifyEmail || 'bryan@ngpllc.co' } }];" } } });

const n7 = ifElse({ "version": 2.2, "config": { "name": "Valid Lead?", "parameters": { "conditions": { "options": { "caseSensitive": true, "leftValue": "", "typeValidation": "loose" }, "conditions": [{ "leftValue": expr("{{ $json.ok }}"), "operator": { "type": "boolean", "operation": "true", "singleValue": true } }], "combinator": "and" } } } });

const n8 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Save Lead", "parameters": { "resource": "row", "operation": "insert", "dataTableId": { "__rl": true, "mode": "id", "value": "bOVACGerzMBurdNX" }, "columns": { "mappingMode": "defineBelow", "value": { "name": expr("{{ $json.name }}"), "company": expr("{{ $json.company }}"), "email": expr("{{ $json.email }}"), "message": expr("{{ $json.message }}"), "page": expr("{{ $json.page }}"), "source": expr("{{ $json.source }}"), "status": "new" }, "matchingColumns": [], "schema": [] } } } });

const n9 = node({ "type": "n8n-nodes-base.gmail", "version": 2.2, "config": { "name": "Email Lead Alert", "onError": "continueRegularOutput", "credentials": { "gmailOAuth2": { "id": "MxdiWZe5OXsOglun", "name": "Gmail account 5" } }, "parameters": { "resource": "message", "operation": "send", "sendTo": expr("{{ $('Check Lead').first().json.notify }}"), "subject": expr("{{ 'New Creative ISAAC lead: ' + $('Check Lead').first().json.name + ($('Check Lead').first().json.company ? ' (' + $('Check Lead').first().json.company + ')' : '') }}"), "emailType": "text", "message": expr("{{ 'Name: ' + $('Check Lead').first().json.name + '\\nCompany: ' + $('Check Lead').first().json.company + '\\nEmail: ' + $('Check Lead').first().json.email + '\\nPage: ' + $('Check Lead').first().json.page + '\\n\\n' + $('Check Lead').first().json.message }}"), "options": { "appendAttribution": false, "senderName": "Creative ISAAC Site", "replyTo": expr("{{ $('Check Lead').first().json.email }}") } } } });

const n10 = node({ "type": "n8n-nodes-base.respondToWebhook", "version": 1.5, "config": { "name": "Lead OK", "parameters": { "respondWith": "json", "responseBody": "{\"ok\":true}", "options": {  } } } });

const n11 = node({ "type": "n8n-nodes-base.respondToWebhook", "version": 1.5, "config": { "name": "Lead Denied", "parameters": { "respondWith": "json", "responseBody": "{\"ok\":false}", "options": { "responseCode": 401 } } } });

const n12 = trigger({ "type": "n8n-nodes-base.webhook", "version": 2.2, "config": { "name": "Hold Link", "parameters": { "httpMethod": "GET", "path": "ci-hold", "responseMode": "responseNode", "options": { "ignoreBots": true } } } });

const n13 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Hold Load Posts", "executeOnce": true, "alwaysOutputData": true, "parameters": { "resource": "row", "operation": "get", "dataTableId": { "__rl": true, "mode": "id", "value": "cbQraCzHbqUjCtyv" }, "returnAll": true } } });

const n14 = node({ "type": "n8n-nodes-base.code", "version": 2, "config": { "name": "Hold Page", "parameters": { "jsCode": "const q = ($('Hold Link').first().json || {}).query || {};\nconst r = $input.all().map(i => i.json).find(x => x && x.slug === String(q.s || '')) || {};\nconst esc = v => String(v || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\"/g, '&quot;');\nconst shell = b => '<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Creative ISAAC autopilot</title></head><body style=\"font-family:Arial,sans-serif;max-width:600px;margin:28px auto;padding:0 16px;color:#123029\">' + b + '</body></html>';\nlet html;\nif (!r.slug || !q.t || q.t !== r.holdToken) html = shell('<h2>Link not valid</h2><p>This link has expired or was already used.</p>');\nelse if (r.status !== 'scheduled') html = shell('<h2>Nothing to hold</h2><p>Status: ' + esc(r.status) + '</p>');\nelse html = shell('<h2>Hold this article?</h2><p><b>' + esc(r.title) + '</b><br>Scheduled for ' + esc(r.publishAt) + ' (UTC)</p><form method=\"POST\" action=\"https://ngpllc.app.n8n.cloud/webhook/ci-hold-confirm\"><input type=\"hidden\" name=\"s\" value=\"' + esc(r.slug) + '\"><input type=\"hidden\" name=\"t\" value=\"' + esc(q.t) + '\"><button style=\"background:#123029;color:#fff;border:0;border-radius:6px;padding:12px 18px;font-size:15px\">Hold it, don\\'t publish</button></form><p style=\"font-size:13px;color:#666\">If you do nothing, it publishes at the scheduled time.</p>');\nreturn [{ json: { html } }];" } } });

const n15 = node({ "type": "n8n-nodes-base.respondToWebhook", "version": 1.5, "config": { "name": "Show Hold Page", "parameters": { "respondWith": "text", "responseBody": expr("{{ $json.html }}"), "options": { "responseHeaders": { "entries": [{ "name": "Content-Type", "value": "text/html; charset=utf-8" }] } } } } });

const n16 = trigger({ "type": "n8n-nodes-base.webhook", "version": 2.2, "config": { "name": "Hold Confirm", "parameters": { "httpMethod": "POST", "path": "ci-hold-confirm", "responseMode": "responseNode", "options": { "ignoreBots": true } } } });

const n17 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Confirm Load Posts", "executeOnce": true, "alwaysOutputData": true, "parameters": { "resource": "row", "operation": "get", "dataTableId": { "__rl": true, "mode": "id", "value": "cbQraCzHbqUjCtyv" }, "returnAll": true } } });

const n18 = node({ "type": "n8n-nodes-base.code", "version": 2, "config": { "name": "Hold Decide", "parameters": { "jsCode": "const b = ($('Hold Confirm').first().json || {}).body || {};\nconst r = $input.all().map(i => i.json).find(x => x && x.slug === String(b.s || '')) || {};\nconst ok = !!r.slug && !!b.t && b.t === r.holdToken && r.status === 'scheduled';\nconst msg = ok ? '<h2>Held</h2><p>It won\\'t publish. It\\'s back in the queue as held; release it from the CI Blog Posts table or the Hub.</p>' : '<h2>Not changed</h2><p>The link is not valid or the article is no longer scheduled.</p>';\nreturn [{ json: { key: ok ? r.slug : '__none__', html: '<!doctype html><html><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"></head><body style=\"font-family:Arial,sans-serif;max-width:600px;margin:28px auto;padding:0 16px;color:#123029\">' + msg + '</body></html>' } }];" } } });

const n19 = node({ "type": "n8n-nodes-base.dataTable", "version": 1.1, "config": { "name": "Mark Held", "alwaysOutputData": true, "parameters": { "resource": "row", "operation": "update", "dataTableId": { "__rl": true, "mode": "id", "value": "cbQraCzHbqUjCtyv" }, "matchType": "allConditions", "filters": { "conditions": [{ "keyName": "slug", "condition": "eq", "keyValue": expr("{{ $json.key }}") }] }, "columns": { "mappingMode": "defineBelow", "value": { "status": "held", "note": "held by Bryan from the preview email" }, "matchingColumns": [], "schema": [] } } } });

const n20 = node({ "type": "n8n-nodes-base.respondToWebhook", "version": 1.5, "config": { "name": "Show Hold Result", "parameters": { "respondWith": "text", "responseBody": expr("{{ $('Hold Decide').first().json.html }}"), "options": { "responseHeaders": { "entries": [{ "name": "Content-Type", "value": "text/html; charset=utf-8" }] } } } } });

export default workflow("ci-site-api", "CI - Site API")
  .add(n0)
  .to(n1)
  .to(n2)
  .to(n3)
  .add(n4)
  .to(n5)
  .to(n6)
  .to(n7.onTrue(n8.to(n9.to(n10))).onFalse(n11))
  .add(n12)
  .to(n13)
  .to(n14)
  .to(n15)
  .add(n16)
  .to(n17)
  .to(n18)
  .to(n19)
  .to(n20);
