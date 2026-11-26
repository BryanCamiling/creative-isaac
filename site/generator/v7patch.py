# v7 home ("field guide" book). Applied to build.py before the build while the site deploys without a Git repo.
import pathlib
NEW = pathlib.Path(__file__).with_name("v7home.txt").read_text()
p = pathlib.Path(__file__).with_name("build.py"); s = p.read_text()
if "book-story" not in s:
    a = s.index("CHAPTERS = ["); b = s.index('<div class="marquee"')
    s = s[:a] + NEW + s[b:]
    s = s.replace('cls="v6")', 'cls="v6 v7")')
    s = s.replace("""    EXTRA = f'<link rel="stylesheet" href="/assets/{cls}.css">' if cls else ''""", """    EXTRA = "".join(f'<link rel="stylesheet" href="/assets/{c}.css?v=7">' for c in cls.split())""")
    s = s.replace("wght@12..96,500..800&family=Inter+Tight", "wght@12..96,500..800&family=Instrument+Serif:ital@0;1&family=Inter+Tight")
    for x in ("site.css", "motion.js", "site.js"): s = s.replace(f"/assets/{x}\"", f"/assets/{x}?v=7\"")
    p.write_text(s)
m = p.with_name("assets") / "motion.js"; t = m.read_text()
if "book-live" not in t:
    m.write_text(t.replace("var cio = new IntersectionObserver(function (en) { en.forEach", 'var cio = new IntersectionObserver(function (en) { if (document.body.classList.contains("book-live")) return; en.forEach'))
# v8: field-guide look on every inner page, and a cache bump for changed assets.
p = pathlib.Path(__file__).with_name("build.py"); s = p.read_text()
SIG = 'def page(path, title, desc, body, crumbs=None, faqs=None, schema=None, og_title=None, cls=""):\n'
if 'cls = cls or "v6 v7 ed"' not in s:
    s = s.replace(SIG, SIG + '    cls = cls or "v6 v7 ed"\n')
s = s.replace("?v=7", "?v=8")
p.write_text(s)
# v9: the 3D book always gets a chance to load (not only after window load, and also with Reduce Motion on).
# Until WebGL is live, and wherever it fails, a CSS 3D book (no WebGL needed) sits on the desk instead.
m = p.with_name("assets") / "motion.js"; t = m.read_text()
if "CI_BOOK_V9" not in t:
    t = t.replace("var dio = document.querySelector('[data-diorama]');",
        "var dio = document.querySelector('[data-diorama]'); /* CI_BOOK_V9 */\n"
        "  if (dio) { var cb = document.createElement('div'); cb.className = 'cbook'; cb.setAttribute('aria-hidden', 'true');\n"
        "    cb.innerHTML = '<div class=\"cb-in\"><div class=\"cb-edge cb-e1\"></div><div class=\"cb-edge cb-e2\"></div><div class=\"cb-cover\"><svg viewBox=\"0 0 64 64\"><path d=\"M43.6 18.4 A19 19 0 1 0 43.6 45.6\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"9\" stroke-linecap=\"round\"/><rect x=\"47.5\" y=\"27\" width=\"9\" height=\"23\" rx=\"4.5\" fill=\"currentColor\"/><circle cx=\"52\" cy=\"15.5\" r=\"5.5\" fill=\"currentColor\"/></svg><b>Creative ISAAC</b><i>A field guide to automation specialists</i><small>Vol. I &middot; MMXXVI</small></div></div>';\n"
        "    dio.appendChild(cb); }")
    t = t.replace("if (dio && !reduce && !slow) {", "if (dio) {")
    t = t.replace("s.onload = function () { if (window.CIDiorama) window.CIDiorama.mount(dio, { mode: dio.getAttribute('data-mode') }); };",
        "var fail = function () { dio.classList.remove('live'); document.body.classList.remove('book-live'); var c = dio.querySelector('canvas'); if (c) c.style.display = 'none'; };\n"
        "      s.onerror = fail;\n"
        "      s.onload = function () { if (!window.CIDiorama) return fail(); try { var r = window.CIDiorama.mount(dio, { mode: dio.getAttribute('data-mode') }); if (r && r.catch) r.catch(fail); } catch (e) { fail(); }\n"
        "        setTimeout(function () { var c = dio.querySelector('canvas'); if (c) c.addEventListener('webglcontextlost', fail); else fail(); }, 6000); };")
    t = t.replace("if (document.readyState === 'complete') later(); else addEventListener('load', later);", "setTimeout(start, 30);")
    m.write_text(t)
c = p.with_name("assets") / "v7.css"; t = c.read_text()
if ".cbook" not in t:
    t += """/* v9: CSS 3D book on the desk, shown until the WebGL book is live (and wherever WebGL is unavailable) */
.v7 .stage{background:radial-gradient(60% 55% at 72% 62%,rgba(227,155,45,.22),transparent 70%),repeating-linear-gradient(172deg,rgba(120,60,25,.0) 0 14px,rgba(120,60,25,.16) 15px,rgba(0,0,0,0) 22px),radial-gradient(70% 70% at 62% 58%,#3a2213 0%,#1a0f09 55%,#0d0907 100%)}
.cbook{position:absolute;right:4%;top:56%;width:clamp(240px,30vw,470px);aspect-ratio:3/4;perspective:1800px;transition:opacity .9s ease;pointer-events:none}
.stage.live .cbook{opacity:0}
.cb-in{position:absolute;inset:0;transform-style:preserve-3d;transform:translateY(-50%) rotateX(56deg) rotateZ(-34deg);animation:cbook 7s ease-in-out infinite alternate}
@keyframes cbook{to{transform:translateY(-50%) rotateX(52deg) rotateZ(-30deg) translateZ(6px)}}
.cb-cover{position:absolute;inset:0;transform:translateZ(34px);background:linear-gradient(135deg,#1c4a3d 0%,#123029 45%,#0c211c 100%);border-radius:3px 6px 6px 3px;box-shadow:inset 0 0 0 10px #123029,inset 0 0 0 11px #c8913a,inset 0 0 0 14px #123029,inset 0 0 0 15px rgba(200,145,58,.6),inset 14px 0 18px -10px rgba(0,0,0,.5);color:#E3A945;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:12%;gap:.5em;font-family:var(--ed)}
.cb-cover svg{width:16%;margin-bottom:.4em}
.cb-cover b{font-weight:400;font-size:clamp(1.5rem,2.6vw,2.4rem);line-height:1;letter-spacing:.01em}
.cb-cover i{font-size:clamp(.8rem,1.15vw,1.05rem)}
.cb-cover small{position:absolute;bottom:9%;font:600 .62rem var(--sans);letter-spacing:.3em;text-transform:uppercase;opacity:.8}
.cb-edge{position:absolute;background:repeating-linear-gradient(0deg,#e9dcc0 0 2px,#cdbd9c 2px 3px);}
.cb-e1{left:0;right:0;bottom:0;height:34px;transform-origin:bottom;transform:rotateX(-90deg);background:repeating-linear-gradient(90deg,#e9dcc0 0 2px,#cdbd9c 2px 3px)}
.cb-e1,.cb-e2{box-shadow:inset 0 0 0 3px #123029}
.cb-e2{top:0;bottom:0;right:0;width:34px;transform-origin:right;transform:rotateY(90deg)}
.cb-in::after{content:"";position:absolute;inset:4% -6% -10% 2%;background:radial-gradient(closest-side,rgba(0,0,0,.65),transparent);transform:translateZ(-1px);filter:blur(10px)}
@media (max-width:900px){.cbook{right:auto;left:50%;top:21%;width:min(58vw,300px);margin-left:calc(min(58vw,300px) / -2)}.cb-in{transform:translateY(-50%) rotateX(40deg) rotateZ(-8deg)}@keyframes cbook{to{transform:translateY(-50%) rotateX(36deg) rotateZ(-6deg) translateZ(6px)}}}
@media (prefers-reduced-motion:reduce){.cb-in{animation:none}}
"""
    c.write_text(t)
p = pathlib.Path(__file__).with_name("build.py"); s = p.read_text()
s = s.replace("?v=8", "?v=9")
p.write_text(s)
