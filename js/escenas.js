/* ============================================================
   ESCENAS — apertura, escena fijada, parallax, tablero de días,
   destellos y transiciones. Un interruptor por bloque: pon false para
   apagarlo (el resto sigue funcionando y la invitación queda completa).
   Lo arranca js/animaciones.js (después de GSAP) llamando a XVFx.
   Plantilla corporativa: sin música; el sobre solo hace el gesto de apertura.
   ============================================================ */
const APERTURA     = true;   // pantalla de apertura con sobre ejecutivo
const ESCENAS      = true;   // portada fijada con scroll (pin + scrub)
const PARALLAX     = true;   // formas geométricas al fondo de las secciones
const FLIP         = true;   // tablero de días (cuenta regresiva) en la portada
const CONFETI      = true;   // destellos contenidos en canvas (pocas partículas)
const TRANSICIONES = true;   // títulos por palabras, separadores de línea, galería con profundidad

(function () {
  'use strict';
  const root = document.documentElement;
  const $  = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const noMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const conn = navigator.connection || {};
  const lowEnd = !!conn.saveData ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);

  let C = null;                       // contexto que entrega animaciones.js
  const cleanups = [];                // deshacer todo si algo falla
  const openCbs = [];
  let introActive = false, introOpen = false;

  const api = window.XVFx = {
    flipOn: false,
    canConfetti: CONFETI && !noMotion,
    introPending() { return introActive && !introOpen; },
    whenOpen(fn) { if (introOpen || !introActive) fn(); else openCbs.push(fn); },
    skipIntro, init, scroll, title, burst, destroy
  };

  function fireOpen() {
    introOpen = true;
    openCbs.splice(0).forEach(f => { try { f(); } catch (e) { /* ignora */ } });
  }

  /* Quita el bloqueo y la pantalla de apertura (sin animar): para cualquier salida de emergencia */
  function skipIntro() {
    window.__xvNoIntro = 1;
    root.classList.remove('intro-on');
    const el = $('#intro');
    if (el) el.remove();
    $$('body > [inert]').forEach(n => n.removeAttribute('inert'));
    introActive = false;
    fireOpen();
  }
  if (!APERTURA || noMotion) skipIntro();

  /* ========================================================
     1. APERTURA (sin audio: solo el gesto de abrir el sobre)
     ======================================================== */
  function intro() {
    const el = $('#intro');
    if (!APERTURA || noMotion || window.__xvNoIntro || !el || !root.classList.contains('intro-on')) { skipIntro(); return; }
    const g = C.gsap, btn = $('#intro-btn', el);
    window.__xvIntro = true;            // avisa al vigilante del <head> que todo va bien
    introActive = true;

    const siblings = $$('body > *').filter(n => n !== el && n.tagName !== 'SCRIPT');
    siblings.forEach(n => n.setAttribute('inert', ''));

    const ready = () => {
      if (!btn.disabled) return;
      btn.disabled = false;
      el.classList.add('is-ready');
      try { btn.focus({ preventScroll: true }); } catch (e) { /* ignora */ }
    };
    if (document.readyState === 'complete') ready();
    else { addEventListener('load', ready, { once: true }); setTimeout(ready, 3000); }

    // Un solo elemento enfocable: el Tab no escapa a la página de fondo
    const trap = e => { if (e.key === 'Tab') { e.preventDefault(); if (!btn.disabled) btn.focus(); } };
    document.addEventListener('keydown', trap);

    let done = false, opened = false;
    const finish = () => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', trap);
      fireOpen();
      siblings.forEach(n => n.removeAttribute('inert'));
      el.remove();
      root.classList.remove('intro-on');
      introActive = false;
      try { C.ScrollTrigger.refresh(); } catch (e) { /* ignora */ }
      const h = $('.hero-title');
      if (h) { h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (e) { /* ignora */ } }
    };
    cleanups.push(finish);

    btn.addEventListener('click', () => {
      if (opened || btn.disabled) return;
      opened = true;
      el.classList.add('is-opening');
      btn.setAttribute('aria-disabled', 'true');
      const failsafe = setTimeout(finish, 7000);
      try {
        const q = s => $(s, el);
        const flap = q('.env-flap'), seal = q('.env-seal'), letter = q('.env-letter');
        const body = q('.intro-body'), tap = q('.intro-tap'), head = $$('.intro-pre, .intro-name, .intro-type', el);
        const tl = g.timeline({ defaults: { ease: 'power2.out' }, onComplete() { clearTimeout(failsafe); finish(); } });
        tl.to(tap, { opacity: 0, y: 10, duration: 0.3 }, 0)
          .to(head, { opacity: 0, y: -14, duration: 0.45, stagger: 0.04, ease: 'power1.in' }, 0)
          .to(seal, { scale: 0.5, opacity: 0, duration: 0.3, ease: 'power2.in' }, 0)
          .to(flap, { rotationX: 180, duration: 0.9, ease: 'power2.inOut' }, 0.15)
          .set(flap, { zIndex: 1 }, 0.6)
          .call(() => {
            const r = (q('.env') || el).getBoundingClientRect();
            burst(r.left + r.width / 2, r.top + r.height * 0.4, 'open');
          }, null, 0.85)
          .to(letter, { yPercent: -72, duration: 0.95, ease: 'power3.out' }, 0.8)
          .call(fireOpen, null, 1.85)
          .to(body, { scale: 1.6, duration: 1.1, ease: 'power2.in' }, 1.7)
          .to(el, { opacity: 0, duration: 0.85, ease: 'power1.inOut' }, 1.95);
      } catch (e) { clearTimeout(failsafe); finish(); }
    });
  }

  /* ========================================================
     5. DESTELLOS — canvas propio, muy pocas partículas; se detiene al terminar
     ======================================================== */
  const cf = { cv: null, cx: null, parts: [], raf: 0, last: 0, dpr: 1, cols: null };
  const mobileMQ = matchMedia('(max-width: 768px)');

  function cfColors() {
    if (!cf.cols) {
      const s = getComputedStyle(root);
      cf.cols = ['--clr-cyan', '--clr-cyan-bright', '--clr-white', '--clr-platinum', '--clr-gold']
        .map(k => s.getPropertyValue(k).trim() || 'white');
    }
    return cf.cols;
  }
  function cfStop() {
    cancelAnimationFrame(cf.raf); cf.raf = 0; cf.parts.length = 0;
    if (cf.cv) { cf.cv.remove(); cf.cv = null; cf.cx = null; }
  }
  function cfStep(t) {
    const dt = Math.min(0.05, (t - cf.last) / 1000 || 0.016);
    cf.last = t;
    const cx = cf.cx, d = cf.dpr;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    cx.clearRect(0, 0, cf.cv.width, cf.cv.height);
    const k = Math.exp(-1.7 * dt);
    for (let i = cf.parts.length - 1; i >= 0; i--) {
      const p = cf.parts[i];
      p.age += dt;
      if (p.age >= p.life || p.y > cf.cv.height / d + 40) { cf.parts.splice(i, 1); continue; }
      p.vx *= k; p.vy = (p.vy + p.g * dt) * k;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt; p.wob += p.ws * dt;
      const fade = p.age > p.life * 0.65 ? 1 - (p.age - p.life * 0.65) / (p.life * 0.35) : 1;
      const c = Math.cos(p.rot) * d, s = Math.sin(p.rot) * d;
      cx.setTransform(c, s, -s, c, p.x * d, p.y * d);
      cx.globalAlpha = fade;
      cx.fillStyle = p.col;
      const z = p.size;
      if (!p.shape) { cx.fillRect(-z / 2, -z * 0.12 * Math.abs(Math.cos(p.wob)) - 0.5, z, z * 0.24 * Math.abs(Math.cos(p.wob)) + 1); }   // lámina fina
      else {                                   // destello de 4 puntas
        const r = z * 0.8, q = z * 0.12;
        cx.beginPath();
        cx.moveTo(0, -r); cx.lineTo(q, -q); cx.lineTo(r, 0); cx.lineTo(q, q);
        cx.lineTo(0, r); cx.lineTo(-q, q); cx.lineTo(-r, 0); cx.lineTo(-q, -q);
        cx.closePath(); cx.fill();
      }
    }
    if (cf.parts.length) cf.raf = requestAnimationFrame(cfStep);
    else cfStop();                            // terminó: nada corriendo, nada en el DOM
  }
  function burst(x, y, kind) {
    if (!CONFETI || noMotion || document.hidden) return;
    try {
      const open = kind === 'open';
      let n = lowEnd ? 10 : (mobileMQ.matches ? 14 : 20);      // contenido: pocas partículas
      if (!open) n = Math.round(n * 0.7);
      if (!cf.cv) {
        cf.dpr = Math.min(window.devicePixelRatio || 1, lowEnd ? 1 : 1.5);
        const cv = document.createElement('canvas');
        cv.className = 'fx-canvas'; cv.setAttribute('aria-hidden', 'true');
        cv.width = Math.round(innerWidth * cf.dpr); cv.height = Math.round(innerHeight * cf.dpr);
        document.body.appendChild(cv);
        cf.cv = cv; cf.cx = cv.getContext('2d');
        if (!cf.cx) { cfStop(); return; }
      }
      const cols = cfColors(), sc = Math.max(0.7, Math.min(innerWidth, 900) / 900);
      for (let i = 0; i < n; i++) {
        const a = open ? -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.1 : Math.random() * Math.PI * 2;
        const sp = (open ? 300 + Math.random() * 420 : 130 + Math.random() * 300) * sc;
        cf.parts.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - (open ? 0 : 90),
          g: 520 + Math.random() * 260, size: 7 + Math.random() * 6,
          rot: Math.random() * 6.28, vr: (Math.random() - 0.5) * 8, wob: Math.random() * 6, ws: 5 + Math.random() * 6,
          col: cols[(Math.random() * cols.length) | 0],
          shape: i % 2,
          life: 1.2 + Math.random() * 0.8, age: 0
        });
      }
      if (!cf.raf) { cf.last = performance.now(); cf.raf = requestAnimationFrame(cfStep); }
    } catch (e) { cfStop(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) cfStop(); });

  /* ========================================================
     4. TABLERO DE DÍAS — la plantilla no trae cuenta regresiva en vivo, solo
     "N días para el evento" (#hero-days-remaining). Al abrirse la invitación el
     tablero pasa de N+1 a N, como un tictac de cuenta regresiva.
     ======================================================== */
  function flip() {
    if (!FLIP || noMotion || !document.body.animate) return;
    const src = $('#hero-days-remaining');
    if (!src) return;
    const real = src.textContent.trim();
    if (!/^\d{1,3}$/.test(real) || +real < 1) return;
    const board = document.createElement('span');
    board.className = 'fl'; board.setAttribute('aria-hidden', 'true');
    let digits = [];

    const mk = ch => {
      const d = document.createElement('span');
      d.className = 'fl-d';
      d.innerHTML = '<span class="fl-h fl-t"><b></b></span><span class="fl-h fl-b"><b></b></span>' +
                    '<span class="fl-h fl-t fl-ft"><b></b></span><span class="fl-h fl-b fl-fb"><b></b></span>';
      const bs = $$('b', d);
      const o = { el: d, st: bs[0], sb: bs[1], ft: bs[2], fb: bs[3], ch, an: [] };
      bs.forEach(b => { b.textContent = ch; });
      return o;
    };
    const flipTo = (o, ch) => {
      o.an.forEach(a => a.cancel()); o.an = [];
      o.sb.textContent = o.ch;
      const old = o.ch; o.ch = ch;
      o.st.textContent = ch; o.ft.textContent = old; o.fb.textContent = ch;
      o.el.classList.add('go');
      const a1 = o.ft.parentNode.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' });
      const a2 = o.fb.parentNode.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }], { duration: 260, delay: 200, easing: 'ease-out', fill: 'both' });
      a2.onfinish = () => { o.sb.textContent = ch; o.el.classList.remove('go'); a1.cancel(); a2.cancel(); };
      o.an = [a1, a2];
    };
    const render = (text, animate) => {
      if (text.length !== digits.length) {
        digits.forEach(o => o.el.remove());
        digits = text.split('').map(mk);
        digits.forEach(o => board.appendChild(o.el));
        return;
      }
      text.split('').forEach((ch, i) => { if (digits[i].ch !== ch) { if (animate) flipTo(digits[i], ch); else { digits[i].ch = ch; $$('b', digits[i].el).forEach(b => { b.textContent = ch; }); } } });
    };

    render(String(+real + 1), false);
    src.appendChild(board);
    src.classList.add('fl-on');
    let t = 0;
    api.whenOpen(() => { t = setTimeout(() => render(real, true), 900); });
    api.flipOn = true;
    cleanups.push(() => { clearTimeout(t); board.remove(); src.classList.remove('fl-on'); api.flipOn = false; });
  }

  /* ========================================================
     6a. Títulos por palabras con desenfoque leve
     ======================================================== */
  function title(el, trigger) {
    if (!TRANSICIONES || !el || !C) return false;
    const text = el.textContent.replace(/\s+/g, ' ').trim();
    if (!text) return false;
    const orig = el.innerHTML;
    const sr = document.createElement('span'); sr.className = 'sr-only'; sr.textContent = text;
    const vis = document.createElement('span'); vis.setAttribute('aria-hidden', 'true');
    const words = text.split(' ').map((w, i, a) => {
      const s = document.createElement('span'); s.className = 'tw'; s.textContent = w;
      vis.appendChild(s);
      if (i < a.length - 1) vis.appendChild(document.createTextNode(' '));
      return s;
    });
    el.textContent = ''; el.append(sr, vis);
    cleanups.push(() => { el.innerHTML = orig; });
    const from = { y: 24, opacity: 0 }, to = { y: 0, opacity: 1, duration: 1.0 * C.D, stagger: 0.14, ease: 'power3.out' };
    if (!C.lowEnd) { from.filter = 'blur(5px)'; to.filter = 'blur(0px)'; }
    C.gsap.fromTo(words, from, Object.assign(to, {
      scrollTrigger: { trigger: trigger || el, start: 'top 86%', once: true },
      onStart() { words.forEach(w => { w.style.willChange = 'transform, opacity'; }); },
      onComplete() { C.gsap.set(words, { clearProps: 'transform,opacity,filter,willChange' }); }
    }));
    return true;
  }

  /* ========================================================
     2. ESCENA FIJADA — portada fijada con scroll (pin con scrub)
     ======================================================== */
  function lead(t) {          // primera frase corta del texto real (hasta la primera coma/punto pasada la palabra 9)
    const w = t.replace(/\s+/g, ' ').trim().split(' ');
    let n = Math.min(w.length, 18);
    for (let i = 9; i < w.length && i < 22; i++) { if (/[,;.]$/.test(w[i])) { n = i + 1; break; } }
    return w.slice(0, n).join(' ').replace(/[,;:.\s]+$/, '');
  }

  function escena() {
    if (!ESCENAS || C.lowEnd) return;
    const g = C.gsap, ST = C.ScrollTrigger;
    const hero = $('#hero'), content = $('.hero-inner', hero || document);
    if (!hero || !content) return;
    const name = $('.hero-title', hero), bg = $('.hero-bg-img', hero);
    const clean = n => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
    const meta = $$('.hero-meta-item', hero).map(clean);          // fecha, hora y lugar reales de la portada
    const data = { kick: clean($('.hero-type', hero)), quote: lead(clean($('.about-text'))), date: meta[0], time: meta[1], venue: meta[2] };
    if (!name || !(data.date || data.time || data.venue)) return;

    const mm = g.matchMedia();
    cleanups.push(() => mm.revert());
    // Solo si el alto alcanza para que la portada completa quepa en una pantalla (si no, el pin recortaría el contenido)
    mm.add({ full: '(min-width: 769px) and (min-height: 800px)', short: '(max-width: 768px) and (min-height: 700px)' }, mc => {
      if (hero.offsetHeight > innerHeight + 2) return;
      const full = !!mc.conditions.full;
      const mk = (cls, t, tag) => { if (!t) return null; const e = document.createElement(tag || 'p'); e.className = 'scene-i ' + cls; e.textContent = t; return e; };
      const layer = document.createElement('div');
      layer.className = 'scene'; layer.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('div'); inner.className = 'scene-in';
      const orn = document.createElement('span'); orn.className = 'scene-i scene-orn'; orn.innerHTML = '<i></i>';
      const quote = mk('scene-quote', data.quote);
      [full ? mk('scene-kick', data.kick) : null, quote, quote ? orn : null,
       mk('scene-date', data.date), mk('scene-time', data.time), mk('scene-venue', data.venue)]
        .filter(Boolean).forEach(e => inner.appendChild(e));
      layer.appendChild(inner);
      const veil = document.createElement('div');
      veil.className = 'scene-veil'; veil.setAttribute('aria-hidden', 'true');
      hero.insertBefore(veil, content);
      hero.appendChild(layer);
      hero.classList.add('scene-on');

      let shift = 0;
      const place = () => {          // usa offsets (ignoran transform): seguro en cualquier momento
        const H = hero.offsetHeight, top0 = content.offsetTop;
        const nameBottom = top0 + name.offsetTop + name.offsetHeight;
        shift = Math.min(0, Math.max(H * 0.4 - nameBottom, 96 - (top0 + name.offsetTop)));
        layer.style.top = Math.round(nameBottom + shift + 24) + 'px';
        layer.style.bottom = '28px';
        if (quote) { quote.style.display = ''; if (layer.scrollHeight > layer.clientHeight + 1) quote.style.display = 'none'; }
      };
      place();

      const fade = ['.hero-badge', '.hero-company', '.hero-type', '.hero-meta', '.hero-ctas'].map(s => $(s, hero)).filter(Boolean);
      const dist = () => Math.round(innerHeight * (full ? 2.6 : 1.7));
      const lines = $$('.scene-i', layer);
      const will = on => [bg, veil, content, layer].forEach(e => { if (e) e.style.willChange = on ? 'transform, opacity' : ''; });
      const tl = g.timeline({
        defaults: { ease: 'none', overwrite: 'auto' },
        scrollTrigger: {
          trigger: hero, start: 'top top', end: () => '+=' + dist(),
          pin: true, scrub: full ? 0.8 : 0.5, anticipatePin: 1,
          invalidateOnRefresh: true, refreshPriority: 10,
          onRefresh: place, onToggle: s => will(s.isActive)
        }
      });
      tl.to(bg, { scale: 1.18, yPercent: -3, duration: 7.5 }, 0)
        .to(veil, { opacity: 0.9, duration: 3.4 }, 0)
        // Estos elementos también los anima la entrada de la portada: valores de inicio explícitos
        // y arranque en 0.02 para no pisarla mientras el scroll está en 0.
        .fromTo(fade, { autoAlpha: 1, y: 0, immediateRender: false }, { autoAlpha: 0, y: -18, duration: 1.6, stagger: 0.12 }, 0.02)
        .to(content, { y: () => shift, duration: 2.4, ease: 'power1.inOut' }, 0);
      lines.forEach((e, i) => {
        const from = { autoAlpha: 0, y: 26 }, to = { autoAlpha: 1, y: 0, duration: 1.3, ease: 'power2.out' };
        if (full) { from.filter = 'blur(6px)'; to.filter = 'blur(0px)'; }
        if (e === orn) { from.scaleX = 0.2; to.scaleX = 1; }
        tl.fromTo(e, from, to, 2.2 + i * 1.05);
      });
      tl.to({}, { duration: 1.2 }, 2.2 + lines.length * 1.05 + 0.4);
      C.queueRefresh(60);
      return () => { layer.remove(); veil.remove(); hero.classList.remove('scene-on'); will(false); C.queueRefresh(60); };
    });
  }

  /* ========================================================
     3. PARALLAX por capas (solo transform, muy lento): formas geométricas
     ======================================================== */
  // [símbolo, color, x%, y%, tamaño px, recorrido px, giro°]
  const PXD = {
    '#acerca':     [['hex2', 'px-c', 4, 10, 74, -70, 30], ['plus', 'px-w', 90, 62, 30, 60, 90], ['diamond', 'px-b', 84, 8, 36, -40, 90], ['dots', 'px-w', 6, 78, 46, 60, 0]],
    '#agenda':     [['ring', 'px-b', 90, 8, 78, 70, -40], ['plus', 'px-c', 4, 40, 26, -50, 90], ['hex', 'px-w', 2, 82, 58, 60, 30], ['spark', 'px-g', 92, 70, 24, -40, 60]],
    '#speakers':   [['hex', 'px-b', 2, 6, 70, -60, 40], ['dots', 'px-w', 88, 30, 48, 70, 0], ['diamond', 'px-c', 94, 82, 32, -50, 90], ['plus', 'px-w', 6, 88, 28, 40, 90]],
    '#galeria':    [['ring', 'px-c', 90, 6, 72, -70, 45], ['hex', 'px-w', 1, 44, 56, 80, -25], ['spark', 'px-g', 92, 60, 24, -40, 90], ['plus', 'px-b', 5, 90, 30, 60, 90]],
    '#venue':      [['hex2', 'px-b', 88, 8, 70, 70, -30], ['diamond', 'px-w', 4, 30, 34, -50, 90], ['dots', 'px-c', 6, 82, 44, 60, 0], ['spark', 'px-g', 92, 76, 22, -35, 90]],
    '#sponsors':   [['ring', 'px-b', 3, 10, 70, 60, 40], ['plus', 'px-w', 92, 34, 28, -40, 90], ['hex', 'px-c', 90, 84, 56, -60, -35], ['diamond', 'px-w', 6, 72, 30, 40, 90]],
    '#registro':   [['hex', 'px-c', 3, 14, 66, -70, 30], ['ring', 'px-b', 88, 28, 74, 80, -45], ['spark', 'px-g', 10, 62, 24, 40, 90], ['dots', 'px-w', 86, 82, 44, -50, 0]],
    '#qr-acceso':  [['diamond', 'px-b', 6, 12, 40, 60, 90], ['hex2', 'px-w', 88, 22, 64, -60, 30], ['plus', 'px-c', 8, 78, 28, -40, 90], ['ring', 'px-w', 90, 80, 52, 50, 40]],
    '#contacto':   [['hex', 'px-b', 90, 12, 64, 60, -30], ['dots', 'px-w', 4, 24, 46, -60, 0], ['spark', 'px-g', 8, 80, 24, 40, 90], ['ring', 'px-c', 88, 76, 56, -50, 45]]
  };

  function parallax() {
    if (!PARALLAX) return;
    const g = C.gsap, mm = g.matchMedia();
    cleanups.push(() => mm.revert());
    mm.add({ d: '(min-width: 769px)', m: '(max-width: 768px)' }, mc => {
      const small = !!mc.conditions.m;
      const per = C.lowEnd ? 1 : (small ? 2 : 4);
      const made = [];
      Object.keys(PXD).forEach(sel => {
        const sec = $(sel); if (!sec) return;
        const layer = document.createElement('div');
        layer.className = 'px-layer'; layer.setAttribute('aria-hidden', 'true');
        const icons = PXD[sel].slice(0, per).map(d => {
          const i = document.createElement('span');
          i.className = 'px-i ' + d[1];
          const s = Math.round(d[4] * (small ? 0.75 : 1));
          i.style.cssText = 'left:' + d[2] + '%;top:' + d[3] + '%;width:' + s + 'px;height:' + s + 'px';
          i.innerHTML = '<svg focusable="false"><use href="#i-' + d[0] + '"/></svg>';
          layer.appendChild(i);
          return { el: i, dy: d[5] * (small ? 0.7 : 1), rot: C.lowEnd ? 0 : d[6] };
        });
        sec.classList.add('px-host');
        sec.insertBefore(layer, sec.firstChild);
        made.push([sec, layer]);
        const tl = g.timeline({
          defaults: { ease: 'none' },
          scrollTrigger: {
            trigger: sec, start: 'top bottom', end: 'bottom top', scrub: true,
            onToggle: s => { icons.forEach(o => { o.el.style.willChange = s.isActive ? 'transform' : ''; }); }
          }
        });
        icons.forEach(o => tl.fromTo(o.el, { y: -o.dy / 2, rotation: -o.rot / 2 }, { y: o.dy / 2, rotation: o.rot / 2, duration: 1 }, 0));
      });
      return () => made.forEach(m => { m[1].remove(); m[0].classList.remove('px-host'); });
    });
  }

  /* ========================================================
     6b. Separadores de línea que se dibujan + 6c. galería con profundidad
     ======================================================== */
  const SEP_HALF =
    '<path pathLength="1" d="M10 20H102"/><path pathLength="1" d="M30 15V25"/><path pathLength="1" d="M54 17V23"/>';
  const SEP_SVG =
    '<svg viewBox="0 0 240 40" focusable="false"><g>' + SEP_HALF + '</g>' +
    '<g transform="matrix(-1 0 0 1 240 0)">' + SEP_HALF + '</g><g class="fc">' +
    '<path pathLength="1" d="M120 10.5L128.5 15.25V24.75L120 29.5L111.5 24.75V15.25Z"/>' +
    '<circle pathLength="1" cx="120" cy="20" r="2.2"/></g></svg>';

  function separadores() {
    if (!TRANSICIONES) return;
    const g = C.gsap;
    ['#acerca', '#agenda', '#speakers', '#galeria', '#venue', '#sponsors', '#registro', '#qr-acceso', '#contacto'].forEach(sel => {
      const sec = $(sel); if (!sec) return;
      const w = document.createElement('div');
      w.className = 'ln-sep'; w.setAttribute('aria-hidden', 'true');
      w.innerHTML = SEP_SVG;
      sec.insertBefore(w, sec.firstChild);
      cleanups.push(() => w.remove());
      const strokes = $$('path, circle', w);
      g.set(strokes, { strokeDasharray: 1, strokeDashoffset: 1 });
      const dot = $('circle', w);
      const tl = g.timeline({ scrollTrigger: { trigger: w, start: 'top 92%', once: true },
        onComplete() { g.set(strokes, { clearProps: 'strokeDasharray,strokeDashoffset' }); } });
      tl.to(strokes, { strokeDashoffset: 0, duration: 1.4 * C.D, ease: 'power2.inOut', stagger: 0.05 }, 0)
        .to(dot, { fillOpacity: 0.9, duration: 0.8 }, 0.9 * C.D);
    });
  }

  function galeria() {
    if (!TRANSICIONES) return;
    if (!(window.CSS && CSS.supports && CSS.supports('translate', '0 1px'))) return;
    const g = C.gsap, grid = $('.gallery-grid'), items = $$('.gallery-item');
    if (!grid || !items.length) return;
    const mm = g.matchMedia();
    cleanups.push(() => mm.revert());
    mm.add({ d: '(min-width: 769px)', m: '(max-width: 768px)' }, mc => {
      // En escritorio las tres fotos de la columna derecha se mueven juntas (separación de 6px)
      const K = mc.conditions.d ? [-14, 4, 4, 4] : [-6, -2, 2, 6];
      grid.classList.add('gal-depth');
      items.forEach((it, i) => {
        const k = K[i % K.length];
        const tl = g.timeline({ defaults: { ease: 'none' }, scrollTrigger: {
          trigger: it, start: 'top bottom', end: 'bottom top', scrub: 0.8,
          onToggle: s => { it.style.willChange = s.isActive ? 'translate, scale' : ''; }
        } });
        tl.fromTo(it, { '--gy': -k }, { '--gy': k, duration: 1 }, 0)
          .fromTo(it, { '--gs': 0.955 }, { '--gs': 1, duration: 0.4 }, 0);
      });
      return () => { grid.classList.remove('gal-depth'); items.forEach(it => { it.style.removeProperty('--gy'); it.style.removeProperty('--gs'); it.style.willChange = ''; }); };
    });
  }

  /* ========================================================
     Entradas públicas (las llama animaciones.js dentro de su try/catch)
     ======================================================== */
  function init(ctx) { C = ctx; intro(); flip(); }
  function scroll(ctx) {
    C = ctx;
    escena(); parallax(); separadores(); galeria();
  }
  function destroy() {
    cleanups.splice(0).reverse().forEach(f => { try { f(); } catch (e) { /* ignora */ } });
    cfStop();
    skipIntro();
  }
})();
