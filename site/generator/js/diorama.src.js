// "Field guide" book: a procedural three.js scene of a cloth-bound book on a dark walnut desk, next to a coffee cup.
// As [data-story] scrolls, the cover opens and the leaves turn one by one. Every page is drawn on a canvas at runtime,
// so the site ships no 3D models or images. The left page of each spread repeats the chapter text that is in the HTML
// (read from [data-chapter]), so search engines and screen readers get the same words as the book.
// Bundled with esbuild as a classic script that exposes window.CIDiorama.mount(el).
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, BoxGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry,
  BufferGeometry, Float32BufferAttribute, Vector2, Vector3, MeshStandardMaterial, CanvasTexture,
  AmbientLight, HemisphereLight, SpotLight, DirectionalLight, PCFSoftShadowMap, SRGBColorSpace, RepeatWrapping,
  FrontSide, BackSide, MathUtils, Fog, ACESFilmicToneMapping, CircleGeometry, Points, PointsMaterial, AdditiveBlending,
} from 'three';

const W = 3, D = 4.1, SEG = 36, ZS = 8, N_LEAVES = 6, SPREADS = N_LEAVES + 1;
const GREEN = '#123029', DEEPG = '#0c211c', AMBER = '#E39B2D', PAPER = '#F2EBDD', INK = '#1d1a16', MAROON = '#5b1a1f';
const SERIF = '"Instrument Serif", "Iowan Old Style", Georgia, serif', SANS = '"Inter Tight", system-ui, sans-serif';
const MARK = (ctx, x, y, s, col, dot) => { // the Creative ISAAC mark, from the 64x64 logo SVG
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 64, s / 64);
  ctx.strokeStyle = col; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.stroke(new Path2D('M43.6 18.4 A19 19 0 1 0 43.6 45.6'));
  ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(47.5, 27, 9, 23, 4.5); ctx.fill();
  ctx.fillStyle = dot; ctx.beginPath(); ctx.arc(52, 15.5, 5.5, 0, 7); ctx.fill(); ctx.restore();
};
const ease = (t) => t * t * (3 - 2 * t);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const spacing = (ctx, px) => { if ('letterSpacing' in ctx) ctx.letterSpacing = px + 'px'; };

// ---------- canvas page drawing ----------
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function wrap(ctx, text, x, y, maxW, lh, maxLines = 99) {
  const words = text.split(' '); let line = '', n = 0;
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; if (++n >= maxLines) return y; } else line = t;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
function paper(ctx, w, h, side, seed) {
  ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
  const r = rng(seed);
  for (let i = 0; i < 2600; i++) { ctx.fillStyle = `rgba(90,70,40,${r() * 0.05})`; ctx.fillRect(r() * w, r() * h, 1.5, 1.5); }
  // gutter shadow on the spine side
  const g = side === 'L' ? ctx.createLinearGradient(w, 0, w * 0.82, 0) : ctx.createLinearGradient(0, 0, w * 0.18, 0);
  g.addColorStop(0, 'rgba(60,40,20,.34)'); g.addColorStop(0.35, 'rgba(60,40,20,.08)'); g.addColorStop(1, 'rgba(60,40,20,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
}
function folio(ctx, w, h, side, n, k) {
  ctx.fillStyle = 'rgba(29,26,22,.55)'; ctx.font = `500 ${k * 15}px ${SANS}`; ctx.textAlign = side === 'L' ? 'left' : 'right'; spacing(ctx, k * 3);
  ctx.fillText(side === 'L' ? 'CREATIVE ISAAC' : 'A FIELD GUIDE', side === 'L' ? k * 80 : w - k * 80, k * 82);
  ctx.fillText(String(n), side === 'L' ? k * 80 : w - k * 80, h - k * 60);
  spacing(ctx, 0); ctx.textAlign = 'left';
}
function chapterPage(ctx, w, h, ch, n, k) { // left page of a spread: numeral, headline, paragraph
  paper(ctx, w, h, 'L', 11 + n); folio(ctx, w, h, 'L', n, k);
  const x = k * 86, mw = w - k * 190;
  ctx.fillStyle = AMBER; ctx.font = `italic 400 ${k * 150}px ${SERIF}`; ctx.fillText(ch.num, x - k * 6, k * 330);
  ctx.fillStyle = INK; ctx.font = `400 ${k * 104}px ${SERIF}`;
  const y = wrap(ctx, ch.title, x, k * 470, mw, k * 98);
  ctx.fillStyle = 'rgba(29,26,22,.25)'; ctx.fillRect(x, y - k * 30, k * 90, k * 3);
  ctx.fillStyle = 'rgba(29,26,22,.82)'; ctx.font = `400 ${k * 31}px ${SANS}`;
  wrap(ctx, ch.text, x, y + k * 40, mw - k * 40, k * 46, 9);
}
function plate(ctx, w, h, n, k, cap, draw) { // right page: an illustration with a caption
  paper(ctx, w, h, 'R', 41 + n); folio(ctx, w, h, 'R', n, k);
  const x = k * 100, y = k * 150, pw = w - k * 180, ph = h - k * 420;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, pw, ph); ctx.clip(); draw(ctx, x, y, pw, ph, k); ctx.restore();
  ctx.strokeStyle = 'rgba(29,26,22,.5)'; ctx.lineWidth = k * 1.5; ctx.strokeRect(x, y, pw, ph);
  ctx.fillStyle = 'rgba(29,26,22,.7)'; ctx.font = `italic 400 ${k * 34}px ${SERIF}`; wrap(ctx, cap, x, y + ph + k * 70, pw, k * 42, 3);
}
function landscape(ctx, x, y, w, h, k) { // dusk over ridgelines: the backlog nobody owns
  const sky = ctx.createLinearGradient(0, y, 0, y + h);
  sky.addColorStop(0, '#2a0b10'); sky.addColorStop(0.45, '#7a2423'); sky.addColorStop(0.7, '#d07a3c'); sky.addColorStop(1, '#efc489');
  ctx.fillStyle = sky; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#f7e6c4'; ctx.beginPath(); ctx.arc(x + w * 0.64, y + h * 0.55, w * 0.11, 0, 7); ctx.fill();
  ['#a9483a', '#7d2b2b', '#561d22', '#3a1318', '#220a0e'].forEach((c, i) => {
    const r = rng(7 + i), base = y + h * (0.56 + i * 0.1), amp = h * (0.08 - i * 0.008), f1 = 2 + r() * 3, f2 = 7 + r() * 6, ph = r() * 6;
    ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y + h);
    for (let s = 0; s <= 1.0001; s += 0.01) ctx.lineTo(x + s * w, base - amp * (Math.sin(s * f1 + ph) * 0.7 + Math.sin(s * f2 + ph * 2) * 0.3));
    ctx.lineTo(x + w, y + h); ctx.fill();
    if (i < 3) { ctx.fillStyle = 'rgba(247,230,196,.10)'; ctx.fillRect(x, base + amp * 0.2, w, h * 0.03); }
  });
  for (let i = 0; i < 3; i++) { ctx.strokeStyle = 'rgba(30,10,10,.6)'; ctx.lineWidth = k * 2; const bx = x + w * (0.3 + i * 0.05), by = y + h * (0.3 + i * 0.03); ctx.beginPath(); ctx.moveTo(bx - k * 9, by); ctx.quadraticCurveTo(bx, by - k * 7, bx + k * 9, by); ctx.stroke(); }
}
function portraits(ctx, x, y, w, h, k) { // a shortlist of three
  ctx.fillStyle = '#e6dcc8'; ctx.fillRect(x, y, w, h);
  const tones = [['#123029', '#2b6352'], [MAROON, '#a9483a'], ['#8a5a14', AMBER]], aw = w * 0.25, gap = (w - aw * 3) / 4;
  tones.forEach(([a, b], i) => {
    const ax = x + gap + i * (aw + gap), ay = y + h * 0.16, ah = h * 0.62;
    const g = ctx.createLinearGradient(0, ay, 0, ay + ah); g.addColorStop(0, b); g.addColorStop(1, a);
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(ax, ay + ah); ctx.lineTo(ax, ay + aw / 2); ctx.arc(ax + aw / 2, ay + aw / 2, aw / 2, Math.PI, 0); ctx.lineTo(ax + aw, ay + ah); ctx.fill();
    ctx.fillStyle = 'rgba(10,8,6,.55)'; ctx.beginPath(); ctx.arc(ax + aw / 2, ay + ah * 0.48, aw * 0.17, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.ellipse(ax + aw / 2, ay + ah, aw * 0.36, ah * 0.3, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = INK; ctx.font = `500 ${k * 18}px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(`0${i + 1}`, ax + aw / 2, ay + ah + k * 50); ctx.textAlign = 'left';
  });
}
function workflow(ctx, x, y, w, h, k) { // one lead through six steps
  ctx.fillStyle = DEEPG; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(134,211,180,.08)'; ctx.lineWidth = 1;
  for (let i = 0; i < w; i += k * 36) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i, y + h); ctx.stroke(); }
  for (let i = 0; i < h; i += k * 36) { ctx.beginPath(); ctx.moveTo(x, y + i); ctx.lineTo(x + w, y + i); ctx.stroke(); }
  const P = [[0.2, 0.14], [0.72, 0.24], [0.34, 0.42], [0.7, 0.58], [0.28, 0.74], [0.68, 0.88]].map(([a, b]) => [x + a * w, y + b * h]);
  const names = ['Form', 'Enrich', 'Score', 'Assign', 'Reply', 'Notify'];
  ctx.strokeStyle = '#86D3B4'; ctx.lineWidth = k * 4; ctx.lineJoin = 'round'; ctx.beginPath();
  P.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py))); ctx.stroke();
  const g = ctx.createRadialGradient(P[3][0], P[3][1], 0, P[3][0], P[3][1], k * 90); g.addColorStop(0, 'rgba(227,155,45,.55)'); g.addColorStop(1, 'rgba(227,155,45,0)');
  ctx.fillStyle = g; ctx.fillRect(P[3][0] - k * 90, P[3][1] - k * 90, k * 180, k * 180);
  P.forEach(([px, py], i) => {
    const right = px > x + w / 2;
    ctx.fillStyle = i === 3 ? AMBER : '#F7F4EE'; ctx.beginPath(); ctx.roundRect(px - k * 30, py - k * 30, k * 60, k * 60, k * 12); ctx.fill();
    ctx.fillStyle = i === 3 ? '#F2C27A' : '#B8E6D2'; ctx.font = `500 ${k * 22}px ${SANS}`; ctx.textAlign = right ? 'right' : 'left';
    ctx.fillText(names[i], px + (right ? -k * 46 : k * 46), py + k * 8);
  });
  ctx.textAlign = 'left';
}
function typeList(items, dark) { // typographic plate: big serif list with thin rules
  return (ctx, x, y, w, h, k) => {
    ctx.fillStyle = dark ? DEEPG : MAROON; ctx.fillRect(x, y, w, h);
    const lh = h / (items.length + 0.6);
    items.forEach(([n, t], i) => {
      const yy = y + lh * (i + 0.95);
      ctx.strokeStyle = 'rgba(247,230,196,.22)'; ctx.lineWidth = k * 1.5; ctx.beginPath(); ctx.moveTo(x + k * 40, yy + lh * 0.3); ctx.lineTo(x + w - k * 40, yy + lh * 0.3); ctx.stroke();
      ctx.fillStyle = AMBER; ctx.font = `500 ${k * 18}px ${SANS}`; ctx.fillText(n, x + k * 44, yy - lh * 0.22);
      ctx.fillStyle = '#F4EAD6'; ctx.font = `${i % 2 ? 'italic ' : ''}400 ${Math.min(lh * 0.62, k * 92)}px ${SERIF}`; ctx.fillText(t, x + k * 100, yy);
    });
  };
}
function titlePage(ctx, w, h, k) {
  paper(ctx, w, h, 'R', 5);
  MARK(ctx, k * 90, k * 120, k * 92, GREEN, AMBER);
  ctx.fillStyle = INK; ctx.font = `400 ${k * 120}px ${SERIF}`; ctx.fillText('A field guide', k * 90, k * 400);
  ctx.font = `italic 400 ${k * 120}px ${SERIF}`; ctx.fillText('to automation', k * 90, k * 510); ctx.font = `400 ${k * 120}px ${SERIF}`; ctx.fillText('specialists.', k * 90, k * 620);
  ctx.fillStyle = 'rgba(29,26,22,.25)'; ctx.fillRect(k * 90, k * 700, w - k * 180, k * 2);
  ctx.fillStyle = 'rgba(29,26,22,.55)'; ctx.font = `500 ${k * 16}px ${SANS}`; spacing(ctx, k * 3); ctx.fillText('CONTENTS', k * 90, k * 770); spacing(ctx, 0);
  ['The hire you can’t find', 'Vetted, not sourced', 'HubSpot, lived in', 'Six platforms, one standard', 'Four ways to work', 'Tell us what keeps breaking'].forEach((t, i) => {
    const yy = k * (840 + i * 62);
    ctx.fillStyle = AMBER; ctx.font = `italic 400 ${k * 40}px ${SERIF}`; ctx.fillText(['I', 'II', 'III', 'IV', 'V', 'VI'][i], k * 90, yy);
    ctx.fillStyle = INK; ctx.font = `400 ${k * 40}px ${SERIF}`; ctx.fillText(t, k * 190, yy);
    ctx.fillStyle = 'rgba(29,26,22,.45)'; ctx.font = `400 ${k * 22}px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(String(2 + i * 2), w - k * 90, yy); ctx.textAlign = 'left';
  });
  ctx.fillStyle = 'rgba(29,26,22,.55)'; ctx.font = `400 ${k * 22}px ${SANS}`; ctx.fillText('HubSpot · Salesforce · Monday.com · ClickUp · Make · n8n', k * 90, h - k * 110);
}
function endPage(ctx, w, h, k) {
  paper(ctx, w, h, 'R', 99); folio(ctx, w, h, 'R', 13, k);
  MARK(ctx, w / 2 - k * 110, k * 230, k * 220, GREEN, AMBER);
  ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = `400 ${k * 92}px ${SERIF}`; ctx.fillText('Book a matching call', w / 2, k * 610);
  ctx.font = `italic 400 ${k * 56}px ${SERIF}`; ctx.fillStyle = 'rgba(29,26,22,.7)'; ctx.fillText('Forty-five minutes. No deck.', w / 2, k * 690);
  ctx.fillStyle = AMBER; ctx.beginPath(); ctx.roundRect(w / 2 - k * 190, k * 760, k * 380, k * 84, k * 42); ctx.fill();
  ctx.fillStyle = '#1d1406'; ctx.font = `600 ${k * 30}px ${SANS}`; ctx.fillText('Start at /contact  →', w / 2, k * 813);
  ctx.fillStyle = 'rgba(29,26,22,.6)'; ctx.font = `italic 400 ${k * 30}px ${SERIF}`;
  wrap(ctx, '“Work willingly at whatever you do, as though you were working for the Lord rather than for people.”', w / 2, h - k * 280, w - k * 260, k * 40);
  ctx.font = `500 ${k * 16}px ${SANS}`; ctx.fillText('COLOSSIANS 3:23 · NLT', w / 2, h - k * 150); ctx.textAlign = 'left';
}
function coverFront(ctx, w, h, k) {
  ctx.fillStyle = GREEN; ctx.fillRect(0, 0, w, h);
  const r = rng(3);
  for (let i = 0; i < 9000; i++) { ctx.fillStyle = r() > 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.06)'; ctx.fillRect(r() * w, r() * h, 2, 1); }
  for (let yy = 0; yy < h; yy += 3) { ctx.fillStyle = 'rgba(0,0,0,.05)'; ctx.fillRect(0, yy, w, 1); }
  const foil = ctx.createLinearGradient(0, 0, w, h); foil.addColorStop(0, '#f6cf8a'); foil.addColorStop(0.45, '#c98a2c'); foil.addColorStop(0.7, '#f3c27a'); foil.addColorStop(1, '#a8701f');
  ctx.strokeStyle = foil; ctx.lineWidth = k * 3; ctx.strokeRect(k * 60, k * 60, w - k * 120, h - k * 120); ctx.lineWidth = k * 1.2; ctx.strokeRect(k * 76, k * 76, w - k * 152, h - k * 152);
  MARK(ctx, w / 2 - k * 100, k * 300, k * 200, foil, foil);
  ctx.textAlign = 'center'; ctx.fillStyle = foil; ctx.font = `400 ${k * 128}px ${SERIF}`; ctx.fillText('Creative ISAAC', w / 2, k * 700);
  ctx.font = `italic 400 ${k * 50}px ${SERIF}`; ctx.fillText('A field guide to automation specialists', w / 2, k * 790);
  ctx.font = `500 ${k * 20}px ${SANS}`; spacing(ctx, k * 6); ctx.fillText('VOL. I  ·  MMXXVI', w / 2, h - k * 140); spacing(ctx, 0);
  ctx.textAlign = 'left';
}
function endpaper(ctx, w, h, k) { // inside of the cover: the left page of the first spread
  ctx.fillStyle = DEEPG; ctx.fillRect(0, 0, w, h);
  for (let yy = k * 40, row = 0; yy < h; yy += k * 80, row++) for (let xx = k * 40 + (row % 2) * k * 40; xx < w; xx += k * 80) MARK(ctx, xx - k * 12, yy - k * 12, k * 24, 'rgba(134,211,180,.08)', 'rgba(227,155,45,.25)');
  ctx.fillStyle = PAPER; ctx.fillRect(w * 0.18, h * 0.3, w * 0.64, h * 0.34);
  ctx.strokeStyle = AMBER; ctx.lineWidth = k * 2; ctx.strokeRect(w * 0.18 + k * 14, h * 0.3 + k * 14, w * 0.64 - k * 28, h * 0.34 - k * 28);
  ctx.textAlign = 'center'; ctx.fillStyle = INK; ctx.font = `italic 400 ${k * 82}px ${SERIF}`; ctx.fillText('Ex libris', w / 2, h * 0.43);
  ctx.font = `400 ${k * 34}px ${SERIF}`; ctx.fillText('This book belongs to', w / 2, h * 0.5); ctx.fillText('your team.', w / 2, h * 0.545);
  ctx.fillStyle = AMBER; ctx.font = `500 ${k * 16}px ${SANS}`; ctx.fillText('CREATIVE ISAAC', w / 2, h * 0.6); ctx.textAlign = 'left';
}
function edges() { // the stack of page edges
  const [c, ctx] = canvas(256, 64); ctx.fillStyle = '#e9dfcb'; ctx.fillRect(0, 0, 256, 64);
  for (let y = 0; y < 64; y += 2) { ctx.fillStyle = `rgba(120,95,60,${0.08 + (y % 6 ? 0 : 0.08)})`; ctx.fillRect(0, y, 256, 1); }
  return c;
}
function walnut(size) {
  const [c, ctx] = canvas(size, size), r = rng(21);
  ctx.fillStyle = '#24160d'; ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 220; i++) {
    const y0 = r() * size, a = 6 + r() * 22, f = 1 + Math.floor(r() * 3), ph = r() * 6, lw = 0.6 + r() * 2.6;
    ctx.strokeStyle = r() > 0.5 ? `rgba(70,44,24,${0.25 + r() * 0.4})` : `rgba(10,6,3,${0.2 + r() * 0.4})`; ctx.lineWidth = lw; ctx.beginPath();
    for (let x = 0; x <= size; x += 8) { const yy = y0 + Math.sin((x / size) * Math.PI * 2 * f + ph) * a; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
    ctx.stroke();
  }
  return c;
}

// ---------- scene ----------
export async function mount(host) {
  const story = document.querySelector('[data-story]');
  const chEls = [...document.querySelectorAll('[data-chapter]')];
  const txt = (el, s) => ((el.querySelector(s) || {}).textContent || '').trim();
  const chapters = chEls.slice(1).map((el) => ({ num: txt(el, '.ch-n').split(' ')[0], title: txt(el, 'h2'), text: txt(el, 'p') }));
  try { await Promise.race([Promise.all([`400 40px "Instrument Serif"`, `italic 400 40px "Instrument Serif"`, `400 20px "Inter Tight"`, `500 20px "Inter Tight"`].map((f) => document.fonts.load(f))), new Promise((r) => setTimeout(r, 2500))]); } catch (e) { /* fall back to system serif */ }

  const small = Math.min(innerWidth, innerHeight) < 640;
  const renderer = new WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, small ? 2 : 1.6));
  renderer.outputColorSpace = SRGBColorSpace; renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFSoftShadowMap;
  renderer.setClearColor(0x0d0907);
  renderer.domElement.className = 'diorama-canvas'; renderer.domElement.setAttribute('aria-hidden', 'true');
  host.appendChild(renderer.domElement);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const scene = new Scene(); scene.fog = new Fog(0x0d0907, 18, 44);
  const camera = new PerspectiveCamera(30, 1, 0.1, 120);

  // light: a warm desk lamp from the upper left and a faint cool fill
  scene.add(new HemisphereLight(0xffe3c2, 0x1a120c, 0.55), new AmbientLight(0xffffff, 0.12));
  const lamp = new SpotLight(0xffd6a0, 260, 40, 0.62, 0.75, 1.6); lamp.position.set(-5.5, 11, 5.5); lamp.target.position.set(0.4, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); lamp.shadow.bias = -0.0012; lamp.shadow.normalBias = 0.05; lamp.shadow.radius = 4;
  scene.add(lamp, lamp.target);
  const fill = new DirectionalLight(0x9fc2d8, 0.25); fill.position.set(7, 5, -4); scene.add(fill);

  // desk
  const wood = new CanvasTexture(walnut(small ? 512 : 1024)); wood.colorSpace = SRGBColorSpace; wood.wrapS = wood.wrapT = RepeatWrapping; wood.repeat.set(3, 3); wood.anisotropy = aniso;
  const desk = new Mesh(new PlaneGeometry(60, 60), new MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.05 }));
  desk.rotation.x = -Math.PI / 2; desk.receiveShadow = true; scene.add(desk);

  // coffee cup on a saucer
  const ceramic = new MeshStandardMaterial({ color: 0xefe7da, roughness: 0.32 });
  const V2 = (a) => a.map(([x, y]) => new Vector2(x, y));
  const cup = new Group();
  const body = new Mesh(new LatheGeometry(V2([[0, 0], [0.34, 0], [0.38, 0.04], [0.42, 0.3], [0.5, 0.62], [0.52, 0.66], [0.48, 0.66], [0.46, 0.6], [0.38, 0.3], [0.33, 0.08], [0, 0.08]]), 48), ceramic);
  body.position.y = 0.04; body.castShadow = true; cup.add(body);
  const coffee = new Mesh(new CircleGeometry(0.46, 40), new MeshStandardMaterial({ color: 0x2a160b, roughness: 0.15 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.59; cup.add(coffee);
  const handle = new Mesh(new CylinderGeometry(0.035, 0.035, 0.3, 10), ceramic); handle.position.set(0.58, 0.4, 0); handle.rotation.z = 0.25; handle.castShadow = true; cup.add(handle);
  for (const hy of [0.26, 0.54]) { const b = new Mesh(new BoxGeometry(0.16, 0.05, 0.06), ceramic); b.position.set(0.5, hy, 0); cup.add(b); }
  const saucer = new Mesh(new LatheGeometry(V2([[0, 0], [0.75, 0], [0.86, 0.06], [0.84, 0.08], [0.7, 0.04], [0, 0.04]]), 48), ceramic);
  saucer.castShadow = true; saucer.receiveShadow = true; cup.add(saucer);
  cup.position.set(4.7, 0, -1.6); cup.rotation.y = -0.6; scene.add(cup);
  // fountain pen
  const pen = new Group();
  const barrel = new Mesh(new CylinderGeometry(0.07, 0.07, 2.2, 20), new MeshStandardMaterial({ color: 0x101010, roughness: 0.25, metalness: 0.3 })); barrel.castShadow = true;
  const gold = new MeshStandardMaterial({ color: 0xd6a24a, roughness: 0.25, metalness: 0.9 });
  const nib = new Mesh(new CylinderGeometry(0.0, 0.07, 0.35, 20), gold); nib.position.y = -1.27;
  const band = new Mesh(new CylinderGeometry(0.075, 0.075, 0.08, 20), gold); band.position.y = 0.6;
  pen.add(barrel, nib, band); pen.rotation.set(Math.PI / 2, 0, 1.15); pen.position.set(-4.4, 0.07, 1.7); scene.add(pen);

  // dust drifting through the lamp light
  const dustN = small ? 140 : 320, dustP = new Float32Array(dustN * 3), dustSeed = new Float32Array(dustN), dr = rng(77);
  for (let i = 0; i < dustN; i++) { dustP.set([-5 + dr() * 10, 0.3 + dr() * 5, -3.5 + dr() * 7], i * 3); dustSeed[i] = dr() * 100; }
  const dustG = new BufferGeometry(); dustG.setAttribute('position', new Float32BufferAttribute(dustP, 3));
  const [sc, sctx] = canvas(64, 64); const sg = sctx.createRadialGradient(32, 32, 0, 32, 32, 32); sg.addColorStop(0, 'rgba(255,225,180,1)'); sg.addColorStop(1, 'rgba(255,225,180,0)'); sctx.fillStyle = sg; sctx.fillRect(0, 0, 64, 64);
  const dust = new Points(dustG, new PointsMaterial({ size: 0.06, map: new CanvasTexture(sc), transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending }));
  scene.add(dust);

  // ---------- the book ----------
  const K = small ? 0.75 : 1, PW = Math.round(1024 * K), PH = Math.round(1400 * K);
  const tex = (fn) => { const [c, ctx] = canvas(PW, PH); fn(ctx, PW, PH, K); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = aniso; return t; };
  const flipX = (t) => { t.wrapS = RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; return t; };
  const flipY = (t) => { t.wrapT = RepeatWrapping; t.repeat.y = -1; t.offset.y = 1; return t; };
  const cloth = new MeshStandardMaterial({ color: 0x123029, roughness: 0.85 });
  const edgeTex = new CanvasTexture(edges()); edgeTex.colorSpace = SRGBColorSpace;
  const edgeMat = new MeshStandardMaterial({ map: edgeTex, roughness: 0.95 });
  const plates = [
    ['Fig. 1. The backlog nobody owns: half-built workflows, and no one with the hours to finish them.', landscape],
    ['Fig. 2. A shortlist of two or three people, usually inside a week. You interview and choose.', portraits],
    ['Fig. 3. One lead through six steps of a HubSpot workflow, in under two seconds.', workflow],
    ['Fig. 4. Each platform is tested on a real build before anyone reaches your calendar.', typeList([['01', 'HubSpot'], ['02', 'Salesforce'], ['03', 'Monday.com'], ['04', 'ClickUp'], ['05', 'Make'], ['06', 'n8n']], true)],
    ['Fig. 5. Pick the shape of the engagement before the rate.', typeList([['01', 'Dedicated'], ['02', 'Fractional'], ['03', 'Pod'], ['04', 'Scoped project']], false)],
  ];
  // spread 0: endpaper + title page; spread i (1..6): chapter i text + its plate (spread 6 right = the closing page)
  const L = (i) => (i === 0 ? tex(endpaper) : tex((c, w, h, k) => chapterPage(c, w, h, chapters[i - 1] || { num: '', title: '', text: '' }, i * 2, k)));
  const R = (i) => (i === 0 ? tex(titlePage) : i <= plates.length ? tex((c, w, h, k) => plate(c, w, h, i * 2 + 1, k, plates[i - 1][0], plates[i - 1][1])) : tex(endPage));
  const book = new Group(); scene.add(book);
  const BASE = 0.05, BLOCK = 0.34, GAP = 0.004;
  const back = new Mesh(new BoxGeometry(W + 0.12, BASE, D + 0.16), cloth); back.position.set(W / 2 + 0.02, BASE / 2, 0); back.castShadow = back.receiveShadow = true; book.add(back);
  const blockTop = new MeshStandardMaterial({ map: R(SPREADS - 1), roughness: 0.92 });
  const block = new Mesh(new BoxGeometry(W, BLOCK - BASE, D), [edgeMat, edgeMat, blockTop, edgeMat, edgeMat, edgeMat]);
  block.position.set(W / 2, BASE + (BLOCK - BASE) / 2, 0); block.castShadow = block.receiveShadow = true; book.add(block);

  // leaves: a strip from the spine (s=0) to the fore edge (s=1), reshaped as it turns and curls
  function leafGeometry() {
    const g = new BufferGeometry(), idx = [], n = (SEG + 1) * (ZS + 1), uv = new Float32Array(n * 2);
    for (let i = 0; i <= SEG; i++) for (let r = 0; r <= ZS; r++) {
      const a = i * (ZS + 1) + r; uv.set([i / SEG, 1 - r / ZS], a * 2);
      if (i < SEG && r < ZS) { const b = a + ZS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    }
    g.setAttribute('position', new Float32BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    return g;
  }
  // each row of the leaf turns a little ahead of the one behind it, so the near corner leads like a hand lifting it
  function shapeLeaf(g, theta, y0) {
    const p = g.attributes.position.array, ds = W / SEG, lift = Math.sin(theta);
    for (let r = 0; r <= ZS; r++) {
      const zf = r / ZS, z = -D / 2 + zf * D, th = clamp(theta + 0.42 * lift * (zf - 0.5) * 2, 0, Math.PI), curl = (0.75 + 0.5 * zf) * Math.sin(th);
      let x = 0, y = y0;
      for (let i = 0; i <= SEG; i++) {
        const s = i / SEG, a = clamp(th - curl * Math.sin(Math.PI * s * 0.5), 0, Math.PI);
        p.set([x, y, z], (i * (ZS + 1) + r) * 3);
        x += Math.cos(a) * ds; y += Math.sin(a) * ds;
      }
    }
    g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
  }
  const leaves = [];
  for (let i = 0; i < N_LEAVES; i++) {
    const g = leafGeometry();
    const front = new Mesh(g, new MeshStandardMaterial({ map: R(i), roughness: 0.92, side: FrontSide }));
    const backM = new Mesh(g, new MeshStandardMaterial({ map: flipX(L(i + 1)), roughness: 0.92, side: BackSide }));
    front.castShadow = true; front.receiveShadow = backM.receiveShadow = true;
    book.add(front, backM); leaves.push({ g, t: -1 });
  }
  // cover, hinged at the spine: the design on top and the endpaper underneath
  const coverG = new Group(); book.add(coverG);
  const cover = new Mesh(new BoxGeometry(W + 0.12, 0.05, D + 0.16), [cloth, cloth,
    new MeshStandardMaterial({ map: tex(coverFront), roughness: 0.7, metalness: 0.08 }), new MeshStandardMaterial({ map: flipY(flipX(tex(endpaper))), roughness: 0.9 }), cloth, cloth]);
  cover.position.set((W + 0.12) / 2 + 0.02, 0.025, 0); cover.receiveShadow = true; coverG.add(cover);

  // ---------- camera and scroll ----------
  let vw = 1, vh = 1, portrait = false;
  function resize() { vw = host.clientWidth || innerWidth; vh = host.clientHeight || innerHeight; portrait = vw / vh < 0.9; renderer.setSize(vw, vh, false); camera.aspect = vw / vh; camera.updateProjectionMatrix(); }
  new ResizeObserver(resize).observe(host); resize();

  let u = 0, mx = 0, my = 0;
  function readScroll() {
    if (!story) return;
    const r = story.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight);
    u = clamp(-r.top / span, 0, 1.2) * SPREADS;
  }
  addEventListener('scroll', readScroll, { passive: true }); readScroll();
  addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }, { passive: true });

  const camPos = new Vector3(), camLook = new Vector3(), tp = new Vector3(), tl = new Vector3();
  let active = -2, last = performance.now(), first = true, us = u, t0 = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!t0) t0 = now;
    // scroll is eased through a critically damped follow, so a flick of the wheel still turns the page smoothly
    us += (u - us) * (1 - Math.pow(0.0025, dt));
    const U = us;
    if (U > SPREADS + 0.9) return; // the book is covered by the rest of the page
    const intro = clamp((now - t0) / 2400), introE = 1 - Math.pow(1 - intro, 3);
    lamp.intensity = 260 * (0.15 + 0.85 * introE);
    const dp = dustG.attributes.position.array, tt = now / 1000;
    for (let i = 0; i < dustN; i++) { const sd = dustSeed[i]; dp[i * 3] += Math.sin(tt * 0.3 + sd) * 0.0016; dp[i * 3 + 1] += 0.0012 + Math.sin(tt * 0.5 + sd) * 0.001; dp[i * 3 + 2] += Math.cos(tt * 0.27 + sd) * 0.0016; if (dp[i * 3 + 1] > 5.4) dp[i * 3 + 1] = 0.3; }
    dustG.attributes.position.needsUpdate = true;
    // segment 0 opens the cover, segment k turns leaf k-1; each turn takes the first 55% of its segment
    const turn = (k) => ease(clamp((U - k) / 0.55));
    const open = turn(0);
    coverG.rotation.z = open * Math.PI;
    coverG.position.y = MathUtils.lerp(BLOCK + N_LEAVES * GAP + 0.002, 0.05, ease(open));
    leaves.forEach((lf, i) => {
      const t = turn(i + 1); if (Math.abs(t - lf.t) < 1e-4) return; lf.t = t;
      const yR = BLOCK + (N_LEAVES - i) * GAP, yL = BASE + 0.004 + (i + 1) * GAP;
      shapeLeaf(lf.g, t * Math.PI, MathUtils.lerp(yR, yL, ease(t)));
    });
    // camera: low and cinematic over the closed book, then overhead for reading
    const o = ease(clamp(U / 0.85));
    if (portrait) {
      tp.set(MathUtils.lerp(2.2, 0.15, o), MathUtils.lerp(13, 22.5, o), MathUtils.lerp(16, 7.5, o));
      tl.set(MathUtils.lerp(1.55, 0.05, o), 0, MathUtils.lerp(4.2, 2.3, o));
    } else {
      tp.set(MathUtils.lerp(2.6, -0.7, o), MathUtils.lerp(4.6, 10.6, o), MathUtils.lerp(8.2, 4.4, o));
      tl.set(MathUtils.lerp(-1.1, -1.3, o), MathUtils.lerp(0.3, 0, o), MathUtils.lerp(0.2, 0.25, o));
      tp.x += mx * 0.5; tp.y -= my * 0.3;
    }
    const drift = Math.sin(now / 2600) * 0.08; tp.x += drift; tp.z += drift * 0.5;
    tp.y += (1 - introE) * 2.2; tp.z += (1 - introE) * 3.2; // slow dolly in as the lamp warms up
    if (first) { camPos.copy(tp); camLook.copy(tl); first = false; }
    const k = 1 - Math.pow(0.02, dt);
    camPos.lerp(tp, k); camLook.lerp(tl, k);
    camera.position.copy(camPos); camera.lookAt(camLook);
    // the matching chapter card shows while its spread lies open
    const f = U - 0.45; let a = Math.floor(f);
    if (a < 0 || a > SPREADS - 1 || (f - a > 0.62 && a < SPREADS - 1) || U > SPREADS + 0.15) a = -1;
    if (a !== active) { active = a; chEls.forEach((el, i) => el.classList.toggle('on', i === a)); }
    renderer.render(scene, camera);
  }
  document.body.classList.add('book-live');
  requestAnimationFrame((t) => { frame(t); host.classList.add('live'); });
}
