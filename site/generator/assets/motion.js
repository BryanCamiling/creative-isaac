/* Creative ISAAC motion layer: GSAP + ScrollTrigger, Lenis smooth scroll, SplitType headline reveals,
   and a small canvas "workflow network" behind the hero. Everything is skipped under prefers-reduced-motion. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(pointer: fine)').matches;
  var root = document.documentElement;
  var BASE = (document.currentScript && document.currentScript.src) || location.href;

  // scroll progress bar (cheap, runs even without GSAP)
  var bar = document.createElement('div'); bar.className = 'progress'; document.body.appendChild(bar);
  function prog() { var h = root.scrollHeight - innerHeight; bar.style.transform = 'scaleX(' + (h > 0 ? scrollY / h : 0) + ')'; }
  addEventListener('scroll', prog, { passive: true }); prog();

  // 3D workflow diorama: three.js loads as a classic script after the page has loaded, if WebGL works.
  // Runs without GSAP; skipped under reduced motion or Save-Data, where the still image stays.
  var dio = document.querySelector('[data-diorama]');
  var slow = navigator.connection && (navigator.connection.saveData || /(^|-)2g/.test(navigator.connection.effectiveType || ''));
  if (dio && !reduce && !slow) {
    var gl = (function () { try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } })();
    var start = function () {
      if (!gl) return;
      var s = document.createElement('script'); s.src = dio.getAttribute('data-src') || new URL('diorama.js', BASE).href; s.async = true;
      s.onload = function () { if (window.CIDiorama) window.CIDiorama.mount(dio, { mode: dio.getAttribute('data-mode') }); };
      document.head.appendChild(s);
    };
    var later = function () { (window.requestIdleCallback || setTimeout)(start, { timeout: 1200 }); };
    if (document.readyState === 'complete') later(); else addEventListener('load', later);
  }

  // story chapters light up as they reach the middle of the screen (works without 3D or GSAP)
  var chs = document.querySelectorAll('[data-chapter]');
  if (chs.length && 'IntersectionObserver' in window) {
    var cio = new IntersectionObserver(function (en) { en.forEach(function (x) { x.target.classList.toggle('on', x.isIntersecting); }); }, { rootMargin: '-40% 0px -40% 0px' });
    chs.forEach(function (c) { cio.observe(c); });
  } else chs.forEach(function (c) { c.classList.add('on'); });

  // cursor: a small amber dot that grows over links (mouse users only)
  if (fine && !reduce && document.body.classList.contains('v6')) {
    var cur = document.createElement('div'); cur.className = 'cur'; cur.setAttribute('aria-hidden', 'true'); document.body.appendChild(cur);
    var cx = -50, cy = -50, kx = -50, ky = -50;
    addEventListener('pointermove', function (e) { cx = e.clientX; cy = e.clientY; cur.classList.toggle('big', !!e.target.closest('a,button,summary')); }, { passive: true });
    (function loop() { kx += (cx - kx) * 0.25; ky += (cy - ky) * 0.25; cur.style.transform = 'translate(' + kx + 'px,' + ky + 'px)'; requestAnimationFrame(loop); })();
  }

  if (reduce || !window.gsap) return;
  root.classList.add('gsap');
  gsap.registerPlugin(ScrollTrigger);

  // Lenis smooth scrolling, desktop pointers only
  if (window.Lenis && fine) {
    var lenis = new Lenis({ lerp: 0.12, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener('click', function (e) { var id = a.getAttribute('href'); if (id.length > 1 && document.querySelector(id)) { e.preventDefault(); lenis.scrollTo(id, { offset: -84 }); } });
    });
  }

  // headline word reveal
  var h1 = document.querySelector('main h1');
  if (h1 && window.SplitType) {
    var split = new SplitType(h1, { types: 'lines,words', lineClass: 'mline' });
    gsap.from(split.words, { yPercent: 115, duration: 1.0, ease: 'expo.out', stagger: 0.035, delay: 0.1 });
  }

  // statement words light up as you scroll through them
  document.querySelectorAll('[data-scrub]').forEach(function (el) {
    if (!window.SplitType) return;
    var w = new SplitType(el, { types: 'words' }).words;
    gsap.fromTo(w, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 40%', scrub: true } });
  });

  // section reveals (replaces the CSS/IntersectionObserver fallback)
  gsap.utils.toArray('.reveal').forEach(function (el) {
    el.classList.add('in');
    if (el.matches('.grid > .card')) return; // grid cards get the staggered entrance below (two tweens on one card left it invisible)
    gsap.from(el, { y: 28, opacity: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
  });
  // staggered cards inside grids
  gsap.utils.toArray('.grid').forEach(function (g) {
    var cards = g.querySelectorAll(':scope > .card');
    if (cards.length > 1) gsap.from(cards, { y: 24, opacity: 0, duration: 0.7, ease: 'power2.out', stagger: 0.08,
      scrollTrigger: { trigger: g, start: 'top 85%', once: true } });
  });
  // timeline numerals slide in
  gsap.utils.toArray('.tl .n').forEach(function (n) {
    gsap.from(n, { x: -24, opacity: 0, duration: 0.6, ease: 'back.out(2)', scrollTrigger: { trigger: n, start: 'top 90%', once: true } });
  });
  // verses drift slightly while scrolling
  gsap.utils.toArray('.verse').forEach(function (v) {
    gsap.fromTo(v, { y: 20 }, { y: -20, ease: 'none', scrollTrigger: { trigger: v, scrub: true } });
  });

  // subtle tilt on cards for mouse users
  if (fine) document.querySelectorAll('a.card, .flow').forEach(function (c) {
    var qx = gsap.quickTo(c, 'rotationY', { duration: 0.5, ease: 'power3' }), qy = gsap.quickTo(c, 'rotationX', { duration: 0.5, ease: 'power3' });
    gsap.set(c, { transformPerspective: 900 });
    c.addEventListener('pointermove', function (e) { var r = c.getBoundingClientRect(); qx(((e.clientX - r.left) / r.width - 0.5) * 6); qy(-((e.clientY - r.top) / r.height - 0.5) * 6); });
    c.addEventListener('pointerleave', function () { qx(0); qy(0); });
  });

  // section heading wipes and dark band reveals
  gsap.utils.toArray('.section-head h2, .row-between h2').forEach(function (h) {
    gsap.from(h, { clipPath: 'inset(0 100% 0 0)', duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } });
  });
  gsap.utils.toArray('section.dark').forEach(function (d) {
    gsap.from(d, { clipPath: 'inset(6% 4% 6% 4% round 32px)', duration: 1.2, ease: 'expo.out', scrollTrigger: { trigger: d, start: 'top 92%', once: true } });
  });

  // hero workflow network: nodes drift, links form between near nodes, amber pulses travel along links
  var hero = document.querySelector('.hero:not(.hero-3d), .page-hero');
  if (!hero) return;
  var cv = document.createElement('canvas'); cv.className = 'net'; cv.setAttribute('aria-hidden', 'true'); hero.prepend(cv);
  var ctx = cv.getContext('2d'), W, H, dpr = Math.min(devicePixelRatio || 1, 2), nodes = [], pulses = [], running = true;
  function size() { W = hero.offsetWidth; H = hero.offsetHeight; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  size(); addEventListener('resize', size);
  var count = Math.round(Math.min(46, W / 30));
  for (var i = 0; i < count; i++) nodes.push({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .25, vy: (Math.random() - .5) * .25 });
  new IntersectionObserver(function (en) { running = en[0].isIntersecting; if (running) requestAnimationFrame(draw); }).observe(hero);
  var MAX = 150;
  function draw() {
    if (!running) return;
    ctx.clearRect(0, 0, W, H);
    for (var i = 0; i < nodes.length; i++) { var n = nodes[i]; n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > W) n.vx *= -1; if (n.y < 0 || n.y > H) n.vy *= -1; }
    for (i = 0; i < nodes.length; i++) for (var j = i + 1; j < nodes.length; j++) {
      var a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
      if (d < MAX) {
        ctx.strokeStyle = 'rgba(18,48,41,' + (0.12 * (1 - d / MAX)) + ')'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
        if (Math.random() < 0.0009 && pulses.length < 6) pulses.push({ a: a, b: b, t: 0 });
      }
    }
    ctx.fillStyle = 'rgba(18,48,41,.28)';
    for (i = 0; i < nodes.length; i++) { ctx.beginPath(); ctx.arc(nodes[i].x, nodes[i].y, 2, 0, 6.283); ctx.fill(); }
    for (i = pulses.length - 1; i >= 0; i--) {
      var p = pulses[i]; p.t += 0.018; if (p.t >= 1) { pulses.splice(i, 1); continue; }
      var x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
      ctx.fillStyle = 'rgba(227,155,45,.9)'; ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fill();
      ctx.fillStyle = 'rgba(227,155,45,.18)'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 6.283); ctx.fill();
    }
    requestAnimationFrame(draw);
  }
  requestAnimationFrame(draw);
})();
