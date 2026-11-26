# creative-isaac

Creative ISAAC's growth system: the website and the n8n workflows behind its lead engine, blog and social posting. It is kept separate from every client system.

## site/
Source for the Vercel project `creative-isaac-site`.
- `generator/build.py` generates every page as static HTML (content, JSON-LD, sitemap, llms.txt, robots).
- `api/lead.js` is the contact form's server side. It forwards to the n8n `ci-lead` webhook with a shared secret header.
- `api/insights.js` server-renders /insights/ and each article from the n8n `ci-posts` feed. It also serves /insights-sitemap.xml.
- Build: `npm install && npm run build`. Deploy: `vercel deploy --prod` from `site/`.
- Environment variables (set in Vercel, never in this repo): `SITE_URL`, `CI_POSTS_URL`, `N8N_LEAD_WEBHOOK`, `LEAD_WEBHOOK_SECRET`.

## n8n/
Workflow SDK sources for the NGP n8n cloud instance, in the "Creative ISAAC" folder.
- `ci-blog-engine.js`: runs daily at 5:40 Manila. It researches and writes up to 3 article drafts, runs 15 quality checks and emails a summary.
- `ci-blog-autopilot.js`: on publish days it schedules one clean draft with a 24-hour hold and emails preview and hold links. Each hour it publishes posts that are due.
- `ci-site-api.js`: serves the posts feed for the site, takes leads (secret checked) and handles the hold links.
- `ci-social-drafts.js`: takes each newly published article, gives the social copy a humanizer pass and saves LinkedIn page, personal LinkedIn and Facebook drafts in Postiz for approval.
- `ci-topic-queue.json`: the 100-topic seed for the CI Topic Queue table.
- `flatten.mjs`: helper that turns SDK files with helpers into fully literal SDK code that n8n accepts.

Settings live in the CI Settings data table. Secrets live only in n8n credentials and Vercel env vars.
