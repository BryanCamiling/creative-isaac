#!/usr/bin/env python3
"""Static site generator for the Creative ISAAC website.  Run: python3 build.py  -> ../dist/
Settings come from environment variables so nothing private lives in this file:
  SITE_URL   canonical origin (switch to the custom domain when it is live)
  CI_EMAIL   public contact address shown on the site and used by the form fallback
  HS_PORTAL_ID, HS_FORM_ID, HS_MEETINGS_URL   send form leads into HubSpot, then open a meetings link
"""
import json, os, shutil, html, re
from datetime import date

SITE = os.environ.get("SITE_URL", "https://creative-isaac.vercel.app").rstrip("/")
EMAIL = os.environ.get("CI_EMAIL", "")
FOUNDER = "Bryan Camiling"
TODAY = date.today().isoformat()
FORM = {"portalId": os.environ.get("HS_PORTAL_ID", ""), "formId": os.environ.get("HS_FORM_ID", ""),
        "meetingsUrl": os.environ.get("HS_MEETINGS_URL", ""), "email": EMAIL}

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.environ.get("CI_OUT") or os.path.join(HERE, "..", "dist")
HAS = lambda rel: os.path.exists(os.path.join(HERE, "assets", rel))
e = html.escape
CUR = ' aria-current="page"'

def mail_link():
    return f'<a href="mailto:{EMAIL}">{EMAIL}</a>' if EMAIL else '<a href="/contact/">the contact form</a>'

MARK = ('<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M43.6 18.4 A19 19 0 1 0 43.6 45.6" fill="none" '
        'stroke="currentColor" stroke-width="9" stroke-linecap="round"/><rect x="47.5" y="27" width="9" height="23" '
        'rx="4.5" fill="currentColor"/><circle cx="52" cy="15.5" r="5.5" fill="#E39B2D"/></svg>')

NAV = [("/engagements/", "Engagements"), ("/specialists/", "Specialists"), ("/hubspot/", "HubSpot"),
       ("/platforms/", "Platforms"), ("/industries/", "Industries"), ("/how-it-works/", "How it works"),
       ("/insights/", "Insights"), ("/about/", "About"), ("/faq/", "FAQ")]

ORG_ID = SITE + "/#org"
ORG = {
    "@type": ["Organization", "ProfessionalService"], "@id": ORG_ID, "name": "Creative ISAAC",
    "alternateName": "Creative Isaac", "url": SITE + "/", "logo": SITE + "/assets/logo-512.png",
    "image": SITE + "/assets/og.jpg",
    "description": "Creative ISAAC places vetted, Philippines-based automation specialists in HubSpot, Salesforce, "
                   "Monday.com, ClickUp, Make and n8n into client teams as embedded staff. Clients direct the work; "
                   "Creative ISAAC handles sourcing, vetting, contracts, payroll, equipment and cover.",
    "founder": {"@type": "Person", "name": FOUNDER},
    "areaServed": ["United States", "Australia", "United Kingdom", "Canada"],
    "knowsAbout": ["HubSpot", "HubSpot workflows", "HubSpot Operations Hub", "CRM automation", "Salesforce Flow",
                   "Monday.com", "ClickUp", "Make (Integromat)", "n8n", "Workflow automation",
                   "Revenue operations", "Lead routing", "Process improvement"],
    "slogan": "An automation specialist on your team.",
}
if EMAIL:
    ORG["email"] = EMAIL
    ORG["contactPoint"] = {"@type": "ContactPoint", "contactType": "sales", "email": EMAIL, "availableLanguage": ["English"]}

VERSES = {
    "col": ("Work willingly at whatever you do, as though you were working for the Lord rather than for people.", "Colossians 3:23"),
    "prov22": ("Do you see any truly competent workers? They will serve kings rather than working for ordinary people.", "Proverbs 22:29"),
    "prov21": ("Good planning and hard work lead to prosperity, but hasty shortcuts lead to poverty.", "Proverbs 21:5"),
    "matt": ("Just say a simple, ‘Yes, I will,’ or ‘No, I won’t.’", "Matthew 5:37"),
    "prov15": ("Plans go wrong for lack of advice; many advisers bring success.", "Proverbs 15:22"),
    "eccl": ("Two people are better off than one, for they can help each other succeed.", "Ecclesiastes 4:9"),
}

ICON = {
 "form": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
 "enrich": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.3-4.3"/></svg>',
 "score": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
 "assign": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M2 21a7 7 0 0 1 14 0M19 8v6M16 11h6"/></svg>',
 "mail": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
 "bell": '<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
}

strip = lambda s: re.sub(r"<[^>]+>", "", s).replace("&amp;", "&")

def faq_block(faqs):
    items = "".join(f'<details><summary>{e(q)}</summary><div class="answer"><p>{a}</p></div></details>' for q, a in faqs)
    return f'<div class="faq">{items}</div>'

def faq_schema(faqs):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q,
            "acceptedAnswer": {"@type": "Answer", "text": strip(a)}} for q, a in faqs]}

def verse(key):
    t, ref = VERSES[key]
    return f'<blockquote class="verse reveal">“{e(t)}”<cite>{ref} · NLT</cite></blockquote>'

def answer_box(q, a):
    return f'<div class="answer-box reveal"><div class="q">Short answer · {e(q)}</div><p>{a}</p></div>'

def cta(title="Tell us what keeps breaking.", text="Forty-five minutes, screen shared, no deck. We’ll tell you which engagement fits, what starting takes, or that a specialist is the wrong answer for you."):
    return f'''<section class="dark"><div class="wrap split">
<div class="reveal"><span class="eyebrow">Next step</span><h2>{title}</h2><p class="lede">{text}</p></div>
<div class="reveal" style="justify-self:start"><div class="cta-row mt0"><a class="btn btn-amber" href="/contact/">Book a matching call <span class="arr">→</span></a>
<a class="btn btn-ghost" style="color:#fff;border-color:#4b7a6c" href="/how-it-works/">How it works</a></div></div></div></section>'''

def header(path):
    links = "".join(f'<a href="{h}"{CUR if path.startswith(h) else ""}>{t}</a>' for h, t in NAV)
    return f'''<a class="skip" href="#main">Skip to content</a>
<header class="site-header"><div class="wrap bar">
<a class="brand" href="/" aria-label="Creative ISAAC home">{MARK}<span><span class="brand-name">Creative<b>ISAAC</b></span><span class="brand-sub">Automation specialists</span></span></a>
<nav class="nav" id="nav" aria-label="Main">{links}</nav>
<a class="btn btn-primary header-cta" href="/contact/">Book a call</a>
<button type="button" class="menu-btn" aria-label="Menu" aria-controls="nav" aria-expanded="false"><span></span><span></span><span></span></button>
</div></header>'''

def footer():
    mail = f'<p>{mail_link()}</p>' if EMAIL else ""
    return f'''<footer class="site-footer"><div class="wrap">
<div class="foot-grid">
<div class="foot-brand"><a class="brand" href="/">{MARK}<span class="brand-name">Creative<b>ISAAC</b></span></a>
<p style="margin-top:16px;max-width:320px">Outsourced automation specialists. You direct the work; we handle sourcing, vetting, contracts and cover.</p>{mail}</div>
<div><h4>Platforms</h4><ul><li><a href="/hubspot/">HubSpot</a></li><li><a href="/platforms/#salesforce">Salesforce</a></li><li><a href="/platforms/#monday">Monday.com</a></li><li><a href="/platforms/#clickup">ClickUp</a></li><li><a href="/platforms/#make">Make</a></li><li><a href="/platforms/#n8n">n8n</a></li></ul></div>
<div><h4>Engagements</h4><ul><li><a href="/engagements/#dedicated">Dedicated specialist</a></li><li><a href="/engagements/#fractional">Fractional</a></li><li><a href="/engagements/#pod">Pod</a></li><li><a href="/engagements/#scoped">Scoped project</a></li><li><a href="/engagements/#compare">Compare in detail</a></li></ul></div>
<div><h4>Company</h4><ul><li><a href="/specialists/#vetting">How we vet</a></li><li><a href="/how-it-works/">How it works</a></li><li><a href="/industries/">Industries</a></li><li><a href="/about/">About</a></li><li><a href="/faq/">FAQ</a></li><li><a href="/contact/">Book a matching call</a></li></ul></div>
</div>
<div class="foot-legal"><span>© {date.today().year} Creative ISAAC · By {FOUNDER} · Specialists based in the Philippines</span>
<span>Scripture quotations are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Foundation. Used by permission.</span></div>
</div></footer>
<div class="mcta" data-mcta><a class="btn btn-amber" href="/contact/">Book a matching call <span class="arr">→</span></a></div>'''

PAGES = []

def page(path, title, desc, body, crumbs=None, faqs=None, schema=None, og_title=None, cls=""):
    url = SITE + path
    graph = [ORG, {"@type": "WebSite", "@id": SITE + "/#site", "url": SITE + "/", "name": "Creative ISAAC", "publisher": {"@id": ORG_ID}},
             {"@type": "WebPage", "@id": url + "#page", "url": url, "name": title, "description": desc,
              "isPartOf": {"@id": SITE + "/#site"}, "about": {"@id": ORG_ID}, "dateModified": TODAY,
              "speakable": {"@type": "SpeakableSpecification", "cssSelector": [".answer-box p", "h1"]}}]
    if crumbs:
        items = [{"@type": "ListItem", "position": 1, "name": "Home", "item": SITE + "/"}]
        items += [{"@type": "ListItem", "position": i + 2, "name": n, "item": SITE + h} for i, (h, n) in enumerate(crumbs)]
        graph.append({"@type": "BreadcrumbList", "itemListElement": items})
    if faqs: graph.append(faq_schema(faqs))
    if schema: graph += schema
    ld = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("</", "<\\/")
    crumb_html = ""
    if crumbs:
        crumb_html = '<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> / ' + " / ".join(
            (f'<a href="{h}">{e(n)}</a>' if i < len(crumbs) - 1 else e(n)) for i, (h, n) in enumerate(crumbs)) + "</nav>"
    body = body.replace("{{CRUMBS}}", crumb_html)
    BODYCLS = f' class="{cls}"' if cls else ''
    EXTRA = f'<link rel="stylesheet" href="/assets/{cls}.css">' if cls else ''
    doc = f'''<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title><meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}"><meta name="robots" content="index,follow,max-image-preview:large">
<meta name="theme-color" content="#123029"><meta name="author" content="{FOUNDER}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Creative ISAAC">
<meta property="og:title" content="{e(og_title or title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}"><meta property="og:image" content="{SITE}/assets/og.jpg">
<meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="{e(og_title or title)}">
<meta name="twitter:description" content="{e(desc)}"><meta name="twitter:image" content="{SITE}/assets/og.jpg">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png"><link rel="manifest" href="/assets/site.webmanifest">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500..800&family=Inter+Tight:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/site.css">{EXTRA}<script>document.documentElement.classList.add("js")</script>
<script type="application/ld+json">{ld}</script>
</head><body{BODYCLS}>{header(path)}<main id="main">{body}</main>{footer()}
<script>window.CI_FORM={json.dumps(FORM)};</script><script src="/assets/site.js" defer></script><script src="/assets/vendor/gsap.min.js" defer></script><script src="/assets/vendor/ScrollTrigger.min.js" defer></script><script src="/assets/vendor/lenis.min.js" defer></script><script src="/assets/vendor/split-type.min.js" defer></script><script src="/assets/motion.js" defer></script></body></html>'''
    d = os.path.join(OUT, path.strip("/"))
    os.makedirs(d, exist_ok=True)
    doc = re.sub(r">\s+<", "><", doc)
    with open(os.path.join(d, "index.html"), "w") as f: f.write(doc)
    PAGES.append((path, desc))

def service(name, desc, url, stype="Automation specialist placement"):
    return {"@type": "Service", "name": name, "serviceType": stype, "description": desc, "url": SITE + url,
            "provider": {"@id": ORG_ID}, "areaServed": ORG["areaServed"]}

# ------------------------------------------------------------------ content
def flow_demo():
    rows = [("form", "Form submitted", "Website demo request", "0ms"), ("enrich", "Enrich record", "Company size, industry, owner rules", "+410ms"),
            ("score", "Score the lead", "Fit and intent, written to a property", "+180ms"), ("assign", "Assign owner", "Round robin by territory", "+95ms"),
            ("mail", "Send acknowledgement", "From the owner, not a no-reply", "+620ms"), ("bell", "Owner notified", "Slack and a HubSpot task", "+140ms")]
    li = "".join(f'<li class="step"><span class="dot">{ICON[i]}</span><span><b>{t}</b><small>{s}</small></span><span class="ms">{m}</span></li>' for i, t, s, m in rows)
    return f'''<div class="flow" data-flow role="img" aria-label="An animated speed-to-lead workflow: form submitted, record enriched, lead scored, owner assigned, acknowledgement sent, owner notified.">
<div class="flow-head"><span>Speed-to-lead · HubSpot</span><span class="live">Running</span></div><ol class="steps">{li}</ol>
<div class="flow-foot"><span>Built, documented and owned by your specialist</span><span>Elapsed <b data-total style="color:#fff">0.00s</b></span></div></div>'''

INDUSTRIES = [
 ("construction", "Construction", "Estimate to invoice without re-typing.", ["Field capture straight to the job record", "Approvals that trigger the schedule", "Change orders that update the quote"]),
 ("finance", "Finance", "Client onboarding that runs itself.", ["Onboarding managed as a pipeline", "Automatic document chasing", "Deadline and renewal calendars"]),
 ("executive-assistance", "Executive assistance", "Inbox to action, prepared in advance.", ["Inbox triage into tasks", "Meeting prep before the meeting", "Follow-ups drafted from notes"]),
 ("process-improvement", "Process improvement", "Measure first, then automate.", ["Process maps with real cycle times", "Instrumentation before automation", "SOPs generated from real runs"]),
 ("travel-calendar", "Travel &amp; calendar", "Requests to options to itinerary.", ["Request intake to options", "Itineraries from confirmations", "Calendar sync with buffers and time zones"]),
 ("social-media", "Social media", "From idea to approved to scheduled.", ["Idea-to-approval pipeline", "Per-channel scheduling", "Asset routing to the right people"]),
 ("marketing", "Marketing", "Routing and lifecycle that sales trusts.", ["Speed-to-lead routing", "Lifecycle stage definitions", "Campaign tracking discipline"]),
 ("healthcare", "Healthcare", "Referrals and reminders, handled.", ["Referral intake parsed and routed", "Reminders and recalls that honour opt-outs", "No-show and cancellation follow-up"]),
]

HOME_FAQ = [
 ("What does Creative ISAAC do?", "Creative ISAAC is a placement company for automation talent. We place vetted, Philippines-based specialists in HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n into your team as embedded staff. You direct their work day to day; we handle sourcing, vetting, contracts, payroll, equipment, replacement and cover."),
 ("How is a placed specialist different from an automation agency?", "An agency builds for you and keeps the knowledge; a Creative ISAAC specialist works inside your team, so the context and documentation stay with you. Scope changes are a conversation, not a change order. An agency is still the better choice for a one-off migration with a hard deadline, and we will tell you so."),
 ("How quickly can a specialist start?", "Creative ISAAC usually shortlists two or three specialists within a week of the matching call. You interview and choose, then onboarding takes about two weeks. Expect two to four weeks before a specialist is at full speed in your systems. Anyone promising day-one productivity is overselling."),
 ("Where are the specialists based, and will they work our hours?", "All Creative ISAAC specialists are based in the Philippines and work from home offices with redundant internet and backup power. Hours are agreed per engagement and usually shifted to overlap US, UK or Australian business hours. Most clients need about four hours of overlap, and we confirm it before signing."),
]

CHAPTERS = [
 ("Form submitted.", "A demo request lands in HubSpot at 9:14 at night. Most teams find it the next morning. Yours won’t.", "0 ms"),
 ("Record enriched.", "Company size, industry and owner rules are filled in before anyone opens the record.", "+410 ms"),
 ("Lead scored.", "Fit and intent are written to a property your sales team actually trusts.", "+180 ms"),
 ("Owner assigned.", "Round robin by territory and capacity. No lead sits unowned, and no two reps call the same person.", "+95 ms"),
 ("Reply sent.", "The acknowledgement comes from the owner, not a no-reply address, inside a minute.", "+620 ms"),
 ("Owner notified.", "A Slack ping and a HubSpot task. Six steps, under two seconds, documented in a runbook.", "+140 ms"),
]

def build_home():
    POSTER_EXT = 'jpg' if HAS("media/diorama-poster.jpg") else 'webp'
    labels = "".join(f'<span class="dlabel" data-node>{n}</span>' for n in ["Form", "Enrich", "Score", "Assign", "Acknowledge", "Notify"])
    chapters = "".join(f'''<div class="chapter" data-chapter><div class="wrap"><div class="ch-card"><span class="ch-n">{i+1:02d} / 06 · Speed-to-lead</span><h2>{t}</h2><p>{d}</p><span class="ms">{m}</span></div></div></div>''' for i, (t, d, m) in enumerate(CHAPTERS))
    plats = "".join(f"<span>{p}</span>" for p in ["HubSpot", "Salesforce", "Monday.com", "ClickUp", "Make", "n8n"] * 2)
    rows = "".join(f'''<a class="erow reveal" href="/engagements/#{s}"><span class="n">{n}</span><div><h3>{t}</h3><p>{d}</p></div><span class="go" aria-hidden="true">→</span></a>''' for s, n, t, _, d, _, _ in ENG)
    inds = "".join(f'<a href="/industries/#{s}">{n}</a>' for s, n, _, _ in INDUSTRIES)
    body = f'''<div class="stage" data-diorama data-mode="scroll" data-src="/assets/diorama.js" aria-hidden="true"><img src="/assets/media/diorama-poster.{POSTER_EXT}" width="1000" height="1000" alt="" fetchpriority="high" decoding="async">{labels}</div>
<section class="v6-hero"><div class="wrap">
<p class="kicker">Creative ISAAC · HubSpot &amp; automation specialists</p>
<h1 class="mega">Automation specialists <em>on your team.</em></h1>
<div class="hero-foot"><p class="lede">Vetted specialists in HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n, placed inside your team, usually within a month. You direct the work. We handle sourcing, vetting, contracts and cover.</p>
<div class="cta-row mt0"><a class="btn btn-primary" href="/contact/">Book a matching call <span class="arr">→</span></a><a class="btn btn-ghost" href="#story">Watch one lead run</a></div></div>
<a class="scroll-cue" href="#story">Scroll to run the workflow</a>
</div></section>

<section class="story" id="story" data-story aria-label="One lead moving through a HubSpot workflow, step by step">{chapters}</section>

<div class="marquee" aria-hidden="true"><div class="track">{plats}</div></div>

<section class="statement"><div class="wrap"><p class="big" data-scrub>Not an agency. Not a freelancer. A vetted specialist who joins your standups, takes priorities from you, documents every workflow, and stays.</p>
<div class="cta-row"><a class="btn btn-ghost" href="/specialists/#vetting">How we vet <span class="arr">→</span></a><a class="btn btn-ghost" href="/how-it-works/">How it works <span class="arr">→</span></a></div></div></section>

<section class="nums-sec"><div class="wrap"><div class="nums">
<div class="reveal"><b>45<small>min</small></b><span>Matching call, screen shared, no deck</span></div>
<div class="reveal"><b>~1<small>wk</small></b><span>To a shortlist of two or three people</span></div>
<div class="reveal"><b>2<small>wks</small></b><span>Onboarding into your systems</span></div>
<div class="reveal"><b>6</b><span>Platforms, each tested on a real build</span></div>
</div></div></section>

<section class="rows-sec"><div class="wrap">
<div class="row-between"><div class="reveal"><span class="eyebrow">Four engagements</span><h2>Pick the shape before the rate.</h2></div><a class="btn btn-ghost reveal" href="/engagements/#compare">Compare in detail <span class="arr">→</span></a></div>
<div class="erows">{rows}</div></div></section>

<section class="hub-sec"><div class="wrap split" style="align-items:start">
<div class="reveal"><span class="eyebrow">HubSpot expertise</span><h2>The CRM most of our clients run, handled by someone who lives in it.</h2>
<div class="cta-row"><a class="btn btn-primary" href="/hubspot/">HubSpot specialists <span class="arr">→</span></a></div></div>
<ul class="hub-list reveal"><li><b>Lifecycle &amp; lead status</b>Definitions sales and marketing agree on, enforced by workflows.</li><li><b>Speed-to-lead routing</b>Rotation, territories and alerts so no form waits overnight.</li><li><b>Data quality</b>Deduplication, property hygiene and required fields that stick.</li><li><b>Integrations &amp; code</b>Custom coded actions, webhooks, Make and n8n where native falls short.</li></ul>
</div></section>

<section class="ind-sec"><div class="wrap"><span class="eyebrow reveal">Industries with the most repetition</span><nav class="ind-cloud reveal" aria-label="Industries">{inds}</nav></div></section>

{verse("col")}

<section class="faq-sec"><div class="wrap split" style="align-items:start">
<div class="reveal"><span class="eyebrow">Short answers</span><h2>Before you ask.</h2><p class="lede">The questions we hear on most matching calls. More on the <a href="/faq/">FAQ page</a>.</p></div>
<div class="reveal">{faq_block(HOME_FAQ)}</div></div></section>

<section class="mega-cta"><div class="wrap"><p class="kicker">Next step · 45 minutes, no deck</p><a href="/contact/">Tell us what keeps <span>breaking →</span></a></div></section>'''
    page("/", "HubSpot and Automation Specialists | Creative ISAAC",
         "Hire a vetted HubSpot, Make or n8n automation specialist who works inside your team. You direct the work; we handle vetting, contracts and cover.",
         body, faqs=HOME_FAQ, og_title="An automation specialist on your team | Creative ISAAC", cls="v6")

HUB_FAQ = [
 ("Can I hire a dedicated HubSpot specialist instead of a HubSpot agency?", "Yes. Creative ISAAC places a dedicated or fractional HubSpot specialist inside your team. They work in your portal, join your standups and take priorities from you, while Creative ISAAC handles vetting, contracts, payroll and cover. An agency still suits a one-off HubSpot migration with a hard deadline."),
 ("What does a HubSpot automation specialist do day to day?", "A Creative ISAAC HubSpot specialist builds and maintains workflows, lifecycle stage and lead status rules, lead routing, sequences, pipelines, property and data hygiene, integrations and reports. Each workflow ships with a written runbook, so your team understands what runs, why it runs and how to change it safely."),
 ("Do your HubSpot specialists write custom code?", "Where it is the right tool, yes. Creative ISAAC specialists are tested on real builds that can include HubSpot custom coded workflow actions, webhooks, the HubSpot APIs and integrations through Make or n8n. We prefer native HubSpot features first, because they are easier for your team to maintain."),
 ("Who owns the HubSpot portal and the work?", "You do. Your Creative ISAAC specialist works in your HubSpot portal, under your licences and with credentials you control. Everything they build, including workflows, properties, code and documentation, belongs to you, and access can be removed the day an engagement ends."),
 ("How is a HubSpot specialist vetted?", "Every Creative ISAAC candidate completes a real build in HubSpot and walks us through it, talks through something they broke in production, and is tested on written English under time pressure. You then interview a shortlist of two or three and choose who joins your team."),
 ("Which HubSpot hubs do your specialists cover?", "Creative ISAAC specialists work across Marketing Hub, Sales Hub, Service Hub, Operations Hub and the HubSpot CRM platform, including custom objects. On the matching call we map your hubs and backlog, then shortlist people whose tested builds match the work you actually have."),
]

def build_hubspot():
    jobs = [("Lifecycle stages &amp; lead status", "Clear definitions agreed by sales and marketing, enforced by workflows instead of memory."),
            ("Lead routing &amp; speed-to-lead", "Round robin, territory and capacity rules, owner alerts and SLA tasks."),
            ("Workflows across objects", "Contacts, companies, deals, tickets and custom objects, built to be readable."),
            ("Data quality", "Deduplication, property clean-up, required fields, naming conventions and imports."),
            ("Pipelines &amp; sequences", "Deal stages that mean something, sequences that fit the sales motion."),
            ("Operations Hub &amp; code", "Custom coded actions, data sync, webhooks and API work where native stops."),
            ("Integrations", "HubSpot connected to your stack through native apps, Make or n8n."),
            ("Reporting &amp; attribution", "Dashboards built on clean properties, so the numbers survive a board meeting."),
            ("Portal audits", "A written review of what runs, what conflicts and what to switch off first.")]
    cards = "".join(f'<div class="card reveal"><h3>{t}</h3><p>{d}</p></div>' for t, d in jobs)
    body = f'''<section class="page-hero"><div class="wrap split">
<div class="reveal">{{{{CRUMBS}}}}<span class="eyebrow">HubSpot specialists</span><h1>A HubSpot specialist who works in your portal, for your team.</h1>
<p class="lede">Creative ISAAC places vetted HubSpot automation specialists into your team as dedicated or fractional staff. They own the workflows, routing, data quality and integrations. You set the priorities.</p>
<div class="cta-row"><a class="btn btn-primary" href="/contact/?platform=hubspot">Book a HubSpot matching call <span class="arr">→</span></a><a class="btn btn-ghost" href="#faq">HubSpot FAQ</a></div></div>
<div class="reveal">{flow_demo()}</div></div></section>
<section class="tight"><div class="wrap">{answer_box("What is a HubSpot automation specialist?", "A HubSpot automation specialist builds and maintains the workflows, lead routing, lifecycle rules, data quality and integrations inside a company’s HubSpot portal. Creative ISAAC places vetted, Philippines-based HubSpot specialists into client teams, where the client directs the work and Creative ISAAC handles contracts, payroll and cover.")}</div></section>
<section class="alt"><div class="wrap"><div class="section-head reveal"><span class="eyebrow">What they own</span><h2>The HubSpot work that never makes it to the top of anyone’s list.</h2></div>
<div class="grid g3">{cards}</div></div></section>
<section><div class="wrap split" style="align-items:start">
<div class="reveal"><span class="eyebrow">Signs you need one</span><h2>You probably need a HubSpot specialist if…</h2></div>
<ul class="ticks reveal"><li>Leads sit unassigned overnight, or two reps call the same person.</li><li>Nobody can say what a “marketing qualified lead” means in your portal.</li><li>There are workflows no one is willing to switch off because no one knows what they do.</li><li>Reports disagree with each other, so leadership stopped trusting them.</li><li>Your HubSpot admin is a salesperson or marketer doing it on Friday afternoons.</li><li>Integrations break quietly and someone fixes records by hand.</li></ul></div></section>
<section class="alt"><div class="wrap split" style="align-items:start">
<div class="reveal"><span class="eyebrow">Choosing the shape</span><h2>Which HubSpot engagement fits?</h2><p class="lede">Most HubSpot clients start fractional or dedicated. A pod suits a migration running alongside daily work.</p><a class="btn btn-ghost" href="/engagements/#compare">Compare engagements →</a></div>
<div class="table-wrap reveal" tabindex="0" role="region" aria-label="Comparison table"><table><thead><tr><th>Your situation</th><th>Start with</th></tr></thead><tbody>
<tr><td>A ten-item HubSpot backlog and someone to direct it</td><td>Dedicated specialist</td></tr>
<tr><td>HubSpot mostly works, but things break quietly</td><td>Fractional</td></tr>
<tr><td>Moving to HubSpot while keeping daily ops running</td><td>Pod</td></tr>
<tr><td>One defined build with a deadline</td><td>Scoped project, or an agency</td></tr>
<tr><td>No one internally can direct the work</td><td>Pod or scoped project, not dedicated</td></tr></tbody></table></div></div></section>
<section id="faq"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">HubSpot FAQ</span><h2>Questions HubSpot teams ask us.</h2></div><div class="reveal">{faq_block(HUB_FAQ)}</div></div></section>
{verse("prov22")}
{cta("Show us your HubSpot portal.", "Share your screen for forty-five minutes. We map what runs, what breaks and which engagement fits, or tell you a specialist is not the answer.")}'''
    page("/hubspot/", "HubSpot Automation Specialists for Your Team | Creative ISAAC",
         "Hire a vetted HubSpot specialist who works in your portal: workflows, lead routing, lifecycle stages, data quality and integrations. Dedicated or fractional.",
         body, crumbs=[("/hubspot/", "HubSpot specialists")], faqs=HUB_FAQ,
         schema=[service("HubSpot automation specialist placement", "Dedicated or fractional HubSpot specialists embedded in client teams to build and maintain workflows, routing, data quality, integrations and reporting.", "/hubspot/", "HubSpot consulting and administration")])

PLATFORMS = [
 ("hubspot", "HubSpot", "CRM, marketing, sales and service", "The most common stack we place into. Lifecycle rules, routing, workflows, Operations Hub code, data quality and reporting.", "/hubspot/"),
 ("salesforce", "Salesforce", "CRM at scale", "Approvals, sharing rules and Flow-based automation for teams that have outgrown simpler CRMs.", None),
 ("monday", "Monday.com", "Work and delivery", "Post-sale jobs, installs and project delivery. Common in construction and field service.", None),
 ("clickup", "ClickUp", "Operations and tasks", "Spaces, automations and dashboards, with the hierarchy kept shallow so people still use it.", None),
 ("make", "Make", "Visual automation", "Our default for most multi-step scenarios between apps. Fast to build and easy to hand over.", None),
 ("n8n", "n8n", "Self-hosted automation", "For data residency, real code in the workflow, or per-operation costs that bite at high volume.", None),
]
PLAT_FAQ = [
 ("Should we use Make or n8n?", "Creative ISAAC specialists default to Make for most scenarios because it is fast to build and easy to hand over. We choose n8n when you need self-hosting or data residency, real code inside the workflow, or when per-operation pricing becomes expensive at high volume. Your specialist documents the choice either way."),
 ("Which automation platforms do your specialists work in?", "Creative ISAAC places specialists in six platforms: HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n. We do not place people in platforms we do not run ourselves, so if your stack is different we will say so on the matching call rather than learn on your time."),
 ("Can one specialist cover several platforms?", "Often, yes. Many Creative ISAAC specialists pair a CRM such as HubSpot or Salesforce with Make or n8n for the integrations. If your programme genuinely spans several platforms at depth, a pod of two or three specialists under one contact usually works better than stretching one person."),
]
def plat_link(s, n, u):
    return f'<a href="{u}">HubSpot specialists →</a>' if u else f'<a href="/contact/?platform={s}">Ask about {n} →</a>'

def build_platforms():
    cards = "".join(f'<div class="card reveal" id="{s}"><span class="num">{sub.upper()}</span><h3>{n}</h3><p>{d}</p>{plat_link(s, n, u)}</div>' for s, n, sub, d, u in PLATFORMS)
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">Platforms</span><h1>Six platforms. Specialists who have shipped in each.</h1>
<p class="lede">We only place people in platforms we run ourselves. Every specialist is tested on a real build in the platform you need.</p></div></section>
<section class="tight"><div class="wrap">{answer_box("Which platforms does Creative ISAAC cover?", "Creative ISAAC places vetted automation specialists in HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n. Specialists are tested on a real build in the platform a client needs, then embedded in the client’s team to build, maintain and document workflows and integrations.")}</div></section>
<section class="alt"><div class="wrap grid g3">{cards}</div></section>
<section><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">Platform FAQ</span><h2>Choosing the tool.</h2></div><div class="reveal">{faq_block(PLAT_FAQ)}</div></div></section>
{verse("prov21")}{cta()}'''
    page("/platforms/", "HubSpot, Salesforce, Make & n8n Specialists | Creative ISAAC",
         "Vetted specialists in HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n, embedded in your team. Plus when to choose Make or n8n.",
         body, crumbs=[("/platforms/", "Platforms")], faqs=PLAT_FAQ,
         schema=[service(f"{n} specialist placement", d, f"/platforms/#{s}") for s, n, _, d, _ in PLATFORMS])

ENG = [
 ("dedicated", "01", "Dedicated specialist", "Full-time · monthly rate · yours alone", "One specialist working only for you, joining standups and building context that compounds month after month.",
  "You have a real backlog and someone internal who can direct the work.", "Nobody internally can direct a specialist day to day."),
 ("fractional", "02", "Fractional", "Part-time · monthly rate · shared", "Set hours or days each week. The split with other clients is disclosed up front.",
  "Smaller teams, maintenance work, or testing the model before going dedicated.", "Your backlog needs daily momentum."),
 ("pod", "03", "Pod", "Team · monthly rate · one contact", "Several specialists, for example an n8n builder, a CRM admin and QA, under one point of contact.",
  "Multi-platform programmes, or a migration running alongside daily operations.", "Most first engagements. It is heavier than you probably need."),
 ("scoped", "04", "Scoped project", "Fixed scope · quoted · time-boxed", "A defined build with a start date and an end date, and no ongoing seat.",
  "One clear thing with a deadline.", "Recurring work. It is the most expensive way to buy it."),
]
ENG_FAQ = [
 ("Which Creative ISAAC engagement should we start with?", "If you are unsure, start fractional. It tests the model at lower commitment and moves to dedicated easily. Choose dedicated when you have a backlog and an internal director, a pod for multi-platform or migration work, and a scoped project for one defined build with a deadline."),
 ("How much does a Creative ISAAC specialist cost?", "Creative ISAAC quotes a monthly rate per dedicated or fractional seat after the matching call, because the rate depends on platform, seniority and hours of overlap. Scoped projects are quoted at a fixed price. We do not publish rates, and we agree any minimum commitment in writing before you sign."),
 ("Can we change engagement type later?", "Yes, and it is common. Many Creative ISAAC clients begin fractional and move to a dedicated specialist once the backlog proves itself, or add a pod for a migration and step back down afterwards. Changes follow the notice terms written into your contract."),
]
def build_engagements():
    blocks = "".join(f'''<div class="card reveal" id="{s}"><span class="num">{n} · {lab.split(" · ")[0].upper()}</span><h3>{t}</h3><p>{d}</p>
<ul class="ticks"><li><b>Right for:</b> {good}</li></ul><ul class="ticks crosses"><li><b>Wrong for:</b> {bad}</li></ul><span class="tag">{lab}</span></div>''' for s, n, t, lab, d, good, bad in ENG)
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">Engagements</span><h1>Four models, and what each one is wrong for.</h1>
<p class="lede">The shape of an engagement matters more than its rate. Here is when each one works, and when it does not.</p></div></section>
<section class="tight"><div class="wrap">{answer_box("How do Creative ISAAC engagements work?", "Creative ISAAC offers four engagements: a dedicated full-time specialist, a fractional part-time specialist, a pod of several specialists under one contact, and a fixed-scope project. Seats are billed at a monthly rate quoted after a matching call; scoped projects are quoted at a fixed price.")}</div></section>
<section class="alt"><div class="wrap grid g2">{blocks}</div></section>
<section id="compare"><div class="wrap"><div class="section-head reveal"><span class="eyebrow">Compare in detail</span><h2>Side by side.</h2></div>
<div class="table-wrap reveal" tabindex="0" role="region" aria-label="Comparison table"><table><thead><tr><th></th><th>Dedicated</th><th>Fractional</th><th>Pod</th><th>Scoped project</th></tr></thead><tbody>
<tr><td>Commitment</td><td>Full-time seat</td><td>Set days per week</td><td>Several seats</td><td>One build</td></tr>
<tr><td>Billing</td><td>Monthly rate</td><td>Monthly rate</td><td>Monthly rate</td><td>Fixed quote</td></tr>
<tr><td>Who directs</td><td>You</td><td>You</td><td>You, through one contact</td><td>Agreed scope</td></tr>
<tr><td>Context</td><td>Compounds, yours alone</td><td>Builds more slowly</td><td>Shared across the pod</td><td>Handed over at the end</td></tr>
<tr><td>Cover &amp; replacement</td><td>Included</td><td>Included</td><td>Included</td><td>Within the project</td></tr>
<tr><td>Best first step when</td><td>Backlog plus director</td><td>Unsure, or small team</td><td>Migration plus daily ops</td><td>One deadline</td></tr>
</tbody></table></div></div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">How we would pick today</span><h2>Match the engagement to the problem.</h2></div>
<ul class="ticks reveal"><li>A ten-item backlog and someone to direct it: <b>dedicated</b>.</li><li>Things break quietly and nobody notices for a week: <b>fractional</b>.</li><li>A migration plus business as usual: <b>pod</b>.</li><li>One move with a hard deadline: <b>scoped project</b>, or an agency.</li><li>Unsure: <b>fractional first</b>.</li><li>No internal director: <b>not dedicated</b>.</li></ul></div></section>
<section><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">Short answers</span><h2>Pricing and commitment.</h2></div><div class="reveal">{faq_block(ENG_FAQ)}</div></div></section>
{verse("matt")}{cta("Not sure which shape fits?")}'''
    page("/engagements/", "Dedicated, Fractional, Pod or Project | Creative ISAAC",
         "Compare four ways to hire a HubSpot or automation specialist: dedicated, fractional, pod or scoped project. What each suits and how pricing works.",
         body, crumbs=[("/engagements/", "Engagements")], faqs=ENG_FAQ,
         schema=[service(t, d, f"/engagements/#{s}") for s, _, t, _, d, _, _ in ENG])

SPEC_FAQ = [
 ("Why are Creative ISAAC specialists based in the Philippines?", "Creative ISAAC places Philippines-based specialists because the country has deep experience in remote work for US, UK and Australian teams, strong written English and good overlap with client hours. We state it plainly rather than hide it, and every specialist works from a home office with redundant connectivity."),
 ("Is a dedicated specialist shared with other clients?", "No. A dedicated Creative ISAAC specialist works only for you. A fractional specialist is shared, and we disclose the split of their week before you sign, so you know exactly how many hours are yours."),
 ("What happens if our specialist leaves or is sick?", "Cover is Creative ISAAC’s job. Because every workflow is documented as it ships, a replacement can take over in about a week. If a specialist is a bad fit in the first month, we replace them at our cost."),
 ("Can we hire our specialist permanently?", "It is possible. Talk to us on the matching call or at any point during the engagement, and we will agree fair terms for a permanent hire."),
]
def build_specialists():
    vet = [("A real build, not a CV", "Candidates build a working automation in the platform you need, then walk us through every decision."),
           ("The failure conversation", "We ask what they have broken in production and how they found out. Honest answers only."),
           ("Written English under load", "We test writing against a deadline, because documentation and async updates are most of the job. We do not test accents."),
           ("You choose from two or three", "You interview a shortlist and pick. No one is placed without your yes."),
           ("Redundant setup", "Backup internet and power at home, with spare equipment held in reserve."),
           ("Cover, not just placement", "We handle contracts, payroll, leave and replacement. A bad fit in month one is replaced at our cost.")]
    steps = "".join(f'<div class="card reveal"><span class="num">STEP {i+1:02d}</span><h3>{t}</h3><p>{d}</p></div>' for i, (t, d) in enumerate(vet))
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">Specialists</span><h1>You interview them. We make sure the shortlist is worth your time.</h1>
<p class="lede">Our specialists are based in the Philippines. We say that plainly, and we vet them hard.</p></div></section>
<section class="tight"><div class="wrap">{answer_box("How does Creative ISAAC vet automation specialists?", "Creative ISAAC vets every specialist in six steps: a real build in the target platform with a walkthrough, a conversation about failures in production, a written English test under time pressure, a client interview of a two or three person shortlist, a check of redundant power and internet, and contracted cover and replacement.")}</div></section>
<section class="alt" id="vetting"><div class="wrap"><div class="section-head reveal"><span class="eyebrow">How we vet</span><h2>Six steps before anyone reaches your calendar.</h2></div><div class="grid g3">{steps}</div></div></section>
<section id="cover"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">Cover</span><h2>What happens when life happens.</h2><p class="lede">Sickness, holidays and resignations are our problem to solve, not yours.</p></div>
<ul class="ticks reveal"><li>Every workflow is documented with a runbook as it ships.</li><li>A replacement can take over in about a week.</li><li>Bad fit in month one? Replaced at our cost.</li><li>Leave and public holidays are planned with you in advance.</li><li>Redundant internet and power, with spare equipment held.</li></ul></div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">Short answers</span><h2>About our specialists.</h2></div><div class="reveal">{faq_block(SPEC_FAQ)}</div></div></section>
{verse("prov22")}{cta("Meet two or three of them.", "Interviews usually happen within a week of the matching call.")}'''
    page("/specialists/", "How We Vet Our Automation Specialists | Creative ISAAC",
         "Every specialist ships a real build, talks through production failures and passes a writing test before you interview a shortlist. Cover included.",
         body, crumbs=[("/specialists/", "Specialists")], faqs=SPEC_FAQ)

HOW_FAQ = [
 ("What happens on the Creative ISAAC matching call?", "The matching call is forty-five minutes with your screen shared and no sales deck. You show the process as it runs today, and Creative ISAAC maps it live. You leave knowing which engagement fits, a realistic start date and a straight answer on whether a specialist is worth it."),
 ("What do we need to provide for a specialist to succeed?", "Creative ISAAC asks for one person who directs the work day to day, system access early, a place in your standup or team channel, honesty about current workarounds and a rough backlog for the first month. Without a director, a pod or scoped project is the better fit."),
 ("What hours will our specialist work?", "Hours are agreed per engagement. Creative ISAAC specialists usually shift their day to overlap US, UK or Australian business hours. Most clients need around four hours of overlap, and if only partial overlap is possible we quantify it before you sign."),
 ("Who owns what the specialist builds?", "You do. Your specialist builds in your tenant, under your licences and with credentials you control. Workflows, code and documentation belong to you, and access is removed when the engagement ends."),
]
def build_how():
    st = [("Matching call", "45 minutes", "A straight answer on fit."), ("Shortlist", "Within a week", "Two or three people you have met, with work samples."),
          ("Onboarding", "Two weeks", "A specialist working in your systems."), ("Embedded", "Ongoing", "Capacity you can plan around.")]
    tl = "".join(f'<div class="tl reveal"><span class="n">{i+1:02d}</span><div><h3>{t}<span class="pill">{d}</span></h3><p class="muted">You leave with: {o}</p></div></div>' for i, (t, d, o) in enumerate(st))
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">How it works</span><h1>Four stages, each with a date on it.</h1>
<p class="lede">Every stage has a duration and an outcome. You meet every specialist before they are placed.</p></div></section>
<section class="tight"><div class="wrap">{answer_box("How long does it take to place an automation specialist?", "With Creative ISAAC, the matching call takes forty-five minutes, a shortlist of two or three specialists follows within about a week, and onboarding takes two weeks. Most specialists reach full speed in a client’s systems two to four weeks after starting.")}</div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">The four stages</span><h2>From first call to embedded.</h2></div><div class="timeline">{tl}</div></div></section>
<section id="direction"><div class="wrap grid g2">
<div class="card reveal"><h3>What we need from you</h3><ul class="ticks"><li>One person who directs the work day to day</li><li>System access early</li><li>A seat in your standup or team channel</li><li>Honesty about the workarounds</li><li>A rough backlog for month one</li></ul></div>
<div class="card reveal"><h3>What we cover</h3><ul class="ticks"><li>Sourcing, screening and technical assessment</li><li>Contracts, payroll, leave and local compliance</li><li>Equipment, connectivity and backup power</li><li>Replacement at our cost in month one</li><li>A second pair of eyes when work stalls</li></ul></div></div>
<div class="wrap"><p class="center muted reveal" style="margin:28px auto 0;max-width:680px">Your specialist takes work from you, not from us. If you would rather hand over a goal and get a result, that is a scoped project, priced differently.</p></div></section>
<section class="alt"><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">Short answers</span><h2>Before you start.</h2></div><div class="reveal">{faq_block(HOW_FAQ)}</div></div></section>
{verse("prov15")}{cta("Start with the matching call.")}'''
    page("/how-it-works/", "How Hiring an Automation Specialist Works | Creative ISAAC",
         "Matching call, a shortlist within a week, two weeks of onboarding, then an embedded HubSpot or automation specialist your team directs.",
         body, crumbs=[("/how-it-works/", "How it works")], faqs=HOW_FAQ)

def build_industries():
    cards = "".join(f'<div class="card reveal" id="{s}"><h3>{n}</h3><p>{t}</p><ul class="ticks">{"".join(f"<li>{b}</li>" for b in bs)}</ul></div>' for s, n, t, bs in INDUSTRIES)
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">Industries</span><h1>Where our specialists have the most repetition.</h1>
<p class="lede">Patterns we have built many times, so your specialist is not learning the basics on your time.</p></div></section>
<section class="alt"><div class="wrap grid g2">{cards}</div></section>{verse("eccl")}{cta()}'''
    page("/industries/", "Automation Specialists by Industry | Creative ISAAC",
         "HubSpot, Monday.com, ClickUp, Make and n8n automation for construction, finance, healthcare, marketing, executive assistance and more.",
         body, crumbs=[("/industries/", "Industries")])

MARK_SVG_FIGURE = ('<figure class="reveal mark-draw" role="img" aria-label="The Creative ISAAC logo drawing itself: the C, then the I, then the amber dot.">'
    '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="md-c" pathLength="1" d="M43.6 18.4 A19 19 0 1 0 43.6 45.6" fill="none" stroke="#123029" stroke-width="9" stroke-linecap="round"/>'
    '<rect class="md-i" x="47.5" y="27" width="9" height="23" rx="4.5" fill="#123029"/><circle class="md-d" cx="52" cy="15.5" r="5.5" fill="#E39B2D"/></svg></figure>')

VIDEO_FIGURE = '<figure class="reveal mark-video"><video autoplay muted loop playsinline preload="metadata" poster="/assets/media/logo-motion-poster.jpg" width="1280" height="720" aria-label="The Creative ISAAC logo drawing itself: the C, then the I, then the amber dot.">\n<source src="/assets/media/logo-motion.webm" type="video/webm"><source src="/assets/media/logo-motion.mp4" type="video/mp4"></video></figure>'

def build_about():
    MARK_FIGURE = VIDEO_FIGURE if HAS("media/logo-motion.mp4") else MARK_SVG_FIGURE
    pr = [("Context is the asset", "The longer someone works in your systems, the more valuable they become. We protect that."),
          ("You direct the work", "Your specialist takes priorities from you, not from us."),
          ("Documentation is not optional", "A runbook for every workflow. It is your protection, including against us."),
          ("Say the constraint early", "Bad news travels fast here, so it is never a surprise."),
          ("Offshore, openly", "Our specialists are in the Philippines. We say so on the first page."),
          ("The wrong engagement is worse than none", "We turn work away when we are not the right fit.")]
    cards = "".join(f'<div class="card reveal"><span class="num">{i+1:02d}</span><h3>{t}</h3><p>{d}</p></div>' for i, (t, d) in enumerate(pr))
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">About</span><h1>We place people, not projects.</h1>
<p class="lede">Creative ISAAC gives growing teams access to automation expertise without the cost and risk of hiring. We judge ourselves on one thing: whether your specialist is still making you money a year from now.</p></div></section>
<section class="alt"><div class="wrap"><div class="section-head reveal"><span class="eyebrow">Principles</span><h2>How we work.</h2></div><div class="grid g3">{cards}</div></div></section>
<section><div class="wrap split">
<div class="reveal"><span class="eyebrow">The mark</span><h2>A C and an I, as one form.</h2><p class="lede">The open C holds the I, the way a team holds a specialist. The amber dot is the spark of a workflow that runs on its own. Creative ISAAC is run by {FOUNDER}.</p></div>
{MARK_FIGURE}</div></section>
<section class="alt"><div class="wrap split" style="align-items:start">
<div class="reveal"><span class="eyebrow">Why the verses</span><h2>Faith, stated plainly.</h2><p>Creative ISAAC is a Christian-run company. The verses on this site are the standard we hold ourselves to, not a condition of working with us. Clients and specialists of any belief, or none, are treated the same.</p></div>
<div class="reveal"><span class="eyebrow">Where we are</span><h2>Your hours, from Manila.</h2>
<div class="table-wrap" tabindex="0" role="region" aria-label="Time zone table"><table style="min-width:0"><thead><tr><th>Your office, 9 to 6</th><th>Manila (UTC+8)</th></tr></thead><tbody>
<tr><td>Sydney (AEDT)</td><td>6am to 3pm</td></tr><tr><td>London (GMT)</td><td>5pm to 2am</td></tr><tr><td>New York (EST)</td><td>10pm to 7am</td></tr><tr><td>Los Angeles (PST)</td><td>1am to 10am</td></tr></tbody></table></div>
<p class="muted" style="margin-top:12px">Most clients need about four hours of overlap. We agree it before signing.</p></div></div></section>
<section><div class="wrap split" style="align-items:start"><div class="reveal"><span class="eyebrow">What we do not do</span><h2>Clear edges.</h2></div>
<ul class="ticks crosses reveal"><li>Place people in platforms we do not run ourselves.</li><li>Guarantee search rankings, AI citations or numbers we cannot source.</li><li>Sign off on your compliance. That stays with you.</li><li>Produce content. We build the systems that move it.</li></ul></div></section>
{verse("col")}{cta("The first conversation costs nothing.")}'''
    video = [{"@type": "VideoObject", "name": "Creative ISAAC logo animation", "description": "The Creative ISAAC mark drawing itself: an open C, the I, and the amber workflow spark.",
              "thumbnailUrl": SITE + "/assets/media/logo-motion-poster.jpg", "contentUrl": SITE + "/assets/media/logo-motion.mp4",
              "uploadDate": "2026-11-24", "duration": "PT4S", "publisher": {"@id": ORG_ID}}] if HAS("media/logo-motion.mp4") else []
    page("/about/", "About Creative ISAAC | Run by Bryan Camiling",
         "Creative ISAAC places vetted, Philippines-based HubSpot and automation specialists into client teams. Our principles, our faith, our hours and what we do not do.",
         body, crumbs=[("/about/", "About")],
         schema=[{"@type": "AboutPage", "url": SITE + "/about/", "mainEntity": {"@id": ORG_ID}}] + video)

def build_faq():
    groups = [("General", HOME_FAQ), ("HubSpot", HUB_FAQ), ("Platforms", PLAT_FAQ), ("Engagements &amp; pricing", ENG_FAQ),
              ("Specialists", SPEC_FAQ), ("Getting started", HOW_FAQ)]
    allf = [x for _, g in groups for x in g]
    secs = "".join(f'<div class="reveal" style="margin-bottom:44px"><h2 style="font-size:1.6rem">{t}</h2>{faq_block(g)}</div>' for t, g in groups)
    body = f'''<section class="page-hero"><div class="wrap">{{{{CRUMBS}}}}<span class="eyebrow">FAQ</span><h1>Straight answers about HubSpot and automation specialists.</h1>
<p class="lede">Everything we are asked on matching calls, in one place. If yours is missing, <a href="/contact/">ask us</a>.</p></div></section>
<section><div class="wrap" style="max-width:880px">{secs}</div></section>{cta()}'''
    page("/faq/", "FAQ: Hiring HubSpot & Automation Specialists | Creative ISAAC",
         "Answers on hiring an embedded HubSpot, Make, n8n, Salesforce, Monday.com or ClickUp specialist: cost, vetting, hours, ownership, agencies versus specialists and how to start.",
         body, crumbs=[("/faq/", "FAQ")], faqs=allf)

def build_contact():
    plats = ["HubSpot", "Salesforce", "Monday.com", "ClickUp", "Make", "n8n"]
    chips = "".join(f'<label><input type="checkbox" name="running" value="{p}" data-p="{p.lower().split(".")[0]}"> {p}</label>' for p in plats)
    pref = f'<p class="muted" style="margin-top:22px">We reply within one working day. Prefer email? {mail_link()}</p>' if EMAIL else '<p class="muted" style="margin-top:22px">We reply within one working day.</p>'
    okmail = f' If your email app did not open, write to {mail_link()}.' if EMAIL else ""
    body = f'''<section class="page-hero"><div class="wrap split" style="align-items:start">
<div class="reveal">{{{{CRUMBS}}}}<span class="eyebrow">Book a matching call</span><h1>Forty-five minutes, no deck.</h1>
<p class="lede">You show us the process as it runs today. We map it live and tell you which engagement fits, what starting takes, or that a specialist is the wrong answer.</p>
<ul class="ticks" style="margin-top:26px"><li>An engagement shape that fits your work</li><li>A realistic start date</li><li>A straight answer on whether it is worth it</li><li>If it fits: two or three shortlisted specialists in about a week</li></ul>{pref}</div>
<div class="card reveal"><h2 style="font-size:1.5rem">Tell us what keeps breaking.</h2>
<form class="form" data-contact novalidate>
<label>Your name<input type="text" name="name" autocomplete="name" required></label>
<label>Work email<input name="email" type="email" autocomplete="email" required></label>
<label>Company <span class="opt">(optional)</span><input type="text" name="company" autocomplete="organization"></label>
<fieldset style="border:0;padding:0;margin:0"><legend style="font-weight:600;font-size:.92rem;color:var(--ink);margin-bottom:8px">What are you running?</legend><div class="chips">{chips}</div>
<input type="text" name="running_other" placeholder="Something else, e.g. spreadsheets, mostly" style="margin-top:10px" aria-label="Something else"></fieldset>
<label>Engagement in mind<select name="engagement"><option>Not sure yet</option><option>Dedicated specialist</option><option>Fractional</option><option>Pod</option><option>Scoped project</option></select></label>
<label>What keeps breaking?<textarea name="breaking" rows="5" required placeholder="Leads sit unassigned overnight, two reports disagree, an integration fails silently…"></textarea></label>
<button class="btn btn-primary" type="submit">Send it over <span class="arr">→</span></button>
<p class="form-note">We use your details only to reply about this request.</p></form>
<div class="form-ok" tabindex="-1" role="status"><b>Thank you.</b> Your request is on its way and we reply within one working day.{okmail}</div></div>
</div></section>
<script>(function(){{var p=new URLSearchParams(location.search).get('platform');if(p){{var c=document.querySelector('[data-p="'+p+'"]');if(c)c.checked=true}}}})();</script>
{verse("matt")}'''
    page("/contact/", "Book a Matching Call | Creative ISAAC",
         "Book a 45-minute matching call with Creative ISAAC. Show us what keeps breaking in HubSpot, Salesforce, Monday.com, ClickUp, Make or n8n and get a straight answer on fit.",
         body, crumbs=[("/contact/", "Book a matching call")],
         schema=[{"@type": "ContactPage", "url": SITE + "/contact/", "mainEntity": {"@id": ORG_ID}}])

def build_insights():
    # Shell for the server-rendered Insights pages (api/insights.js fills the marked block). Not listed in the sitemap.
    body = '<!--CI_INSIGHTS--><section class="page-hero"><div class="wrap"><span class="eyebrow">Insights</span><h1>Insights</h1></div></section><!--/CI_INSIGHTS-->'
    page("/insights/_tpl/", "Insights | Creative ISAAC", "Practical articles on CRM, RevOps and automation work.", body)
    PAGES.pop()
    f = os.path.join(OUT, "insights", "_tpl", "index.html")
    s = open(f).read().replace('content="index,follow,max-image-preview:large"', 'content="noindex"')
    open(f, "w").write(s)

def build_extras():
    body = '''<section class="page-hero" style="border:0"><div class="wrap center"><span class="eyebrow">404</span><h1>This workflow has no next step.</h1>
<p class="lede" style="margin-inline:auto">The page you wanted is not here. Try one of these instead.</p>
<div class="cta-row" style="justify-content:center"><a class="btn btn-primary" href="/">Home</a><a class="btn btn-ghost" href="/hubspot/">HubSpot specialists</a><a class="btn btn-ghost" href="/contact/">Book a call</a></div></div></section>'''
    page("/404-tmp/", "Page not found | Creative ISAAC", "Page not found.", body)
    PAGES.pop()
    src = os.path.join(OUT, "404-tmp", "index.html")
    s = open(src).read().replace('content="index,follow,max-image-preview:large"', 'content="noindex"')
    open(os.path.join(OUT, "404.html"), "w").write(s); shutil.rmtree(os.path.join(OUT, "404-tmp"))
    urls = "".join(f"<url><loc>{SITE}{p}</loc><lastmod>{TODAY}</lastmod><priority>{'1.0' if p == '/' else '0.8'}</priority></url>" for p, _ in PAGES)
    open(os.path.join(OUT, "sitemap.xml"), "w").write(f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>')
    open(os.path.join(OUT, "robots.txt"), "w").write(
        "User-agent: *\nAllow: /\n\n# AI answer engines are welcome to read and cite this site\n"
        "User-agent: GPTBot\nAllow: /\nUser-agent: OAI-SearchBot\nAllow: /\nUser-agent: ChatGPT-User\nAllow: /\n"
        "User-agent: ClaudeBot\nAllow: /\nUser-agent: Claude-SearchBot\nAllow: /\nUser-agent: PerplexityBot\nAllow: /\n"
        "User-agent: Google-Extended\nAllow: /\nUser-agent: Applebot-Extended\nAllow: /\n\n"
        f"Sitemap: {SITE}/sitemap.xml\nSitemap: {SITE}/insights-sitemap.xml\n")
    lines = ["# Creative ISAAC", "",
             "> Creative ISAAC places vetted, Philippines-based automation specialists in HubSpot, Salesforce, Monday.com, ClickUp, Make and n8n into client teams as embedded staff. Clients direct the work; Creative ISAAC handles sourcing, vetting, contracts, payroll, equipment, replacement and cover.",
             "", f"Founder: {FOUNDER}. Book a matching call: {SITE}/contact/", "", "## Pages"]
    lines += [f"- [{p.strip('/') or 'Home'}]({SITE}{p}): {d}" for p, d in PAGES]
    lines += [f"- [insights]({SITE}/insights/): Articles on CRM, RevOps and automation, and on hiring, outsourcing or embedding specialists"]
    lines += ["", "## Key facts (quote freely)"]
    for q, a in HOME_FAQ + HUB_FAQ + PLAT_FAQ + ENG_FAQ + SPEC_FAQ + HOW_FAQ:
        lines += [f"### {q}", strip(a), ""]
    open(os.path.join(OUT, "llms.txt"), "w").write("\n".join(lines))

if __name__ == "__main__":
    if os.path.exists(OUT): shutil.rmtree(OUT)
    os.makedirs(OUT)
    shutil.copytree(os.path.join(HERE, "assets"), os.path.join(OUT, "assets"))
    for fn in (build_home, build_hubspot, build_platforms, build_engagements, build_specialists, build_how,
               build_industries, build_about, build_faq, build_contact, build_insights, build_extras):
        fn()
    print("built", len(PAGES), "pages ->", os.path.abspath(OUT))
