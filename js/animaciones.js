/* ============================================================
   ANIMACIONES AL HACER SCROLL — GSAP 3.12.5 + ScrollTrigger
   Interruptor: pon false para desactivar todo (la invitación queda
   estática y completa, como antes).
   ============================================================ */
const ANIMACIONES_ACTIVAS = true;

(function () {
  'use strict';
  // Cualquier salida temprana también quita la pantalla de apertura (js/escenas.js)
  const FX = window.XVFx || null;
  const bail = () => { if (FX) FX.skipIntro(); };
  if (!ANIMACIONES_ACTIVAS) return bail();
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return bail();   // todo visible, sin animar
  if (!window.gsap || !window.ScrollTrigger) return bail();                           // CDN caído: sin animaciones
  if (performance.now() > 6000) return bail();                                        // CDN llegó tarde: no re-animar

  const root = document.documentElement;
  const mobile = window.matchMedia('(max-width: 768px)').matches;
  const conn = navigator.connection || {};
  const lowEnd = !!conn.saveData ||
    (navigator.deviceMemory && navigator.deviceMemory <= 2) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2);
  const lite = mobile || lowEnd;
  const D = mobile ? 0.72 : 1;               // duraciones más cortas en celular

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  const $  = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));
  const touched = new Set();                 // para restaurar todo si algo falla
  const done = new Set();                    // elementos .reveal que ya anima GSAP
  const isDone = el => done.has(el) || $$('*', el).some(x => done.has(x));

  /* Anima elementos (desde -> hasta) al entrar en pantalla, una sola vez.
     El estado inicial oculto lo pone GSAP (inline), nunca el CSS. */
  const CLEAR = 'transform,opacity,willChange,filter,clipPath';
  function reveal(targets, from, to, trigger, opts) {
    const els = gsap.utils.toArray(targets);
    if (!els.length) return null;
    opts = opts || {};
    els.forEach(e => { touched.add(e); done.add(e); e.style.transition = 'none'; });
    return gsap.fromTo(els, from, Object.assign({
      duration: 0.9 * D, ease: 'power3.out', overwrite: 'auto'
    }, to, {
      scrollTrigger: { trigger: trigger || els[0], start: opts.start || 'top 86%', once: true },
      onStart() { els.forEach(e => { e.style.willChange = 'transform, opacity'; }); },
      onComplete() {
        gsap.set(els, { clearProps: CLEAR });
        els.forEach(e => { e.style.transition = ''; });
      }
    }));
  }

  function bar(el, trigger) {
    reveal(el, { scaleX: 0, opacity: 0 }, { scaleX: 1, opacity: 1, duration: 0.8 * D, ease: 'power2.out' }, trigger || el, { start: 'top 92%' });
  }

  function header(sec) {
    const h = $('.section-header', sec);
    if (!h) return;
    reveal($('.s-pre', h), { y: 16, opacity: 0 }, { y: 0, opacity: 1, delay: 0.1 }, h);
    const t = $('.s-title', h);
    if (FX && FX.title(t, h)) done.add(t);       // revelado por palabras (escenas.js)
    else {                                         // si está apagado, un fundido simple
      const tFrom = { y: 24, opacity: 0 }, tTo = { y: 0, opacity: 1, duration: 1 * D, delay: 0.2 };
      if (!lite) { tFrom.filter = 'blur(5px)'; tTo.filter = 'blur(0px)'; }
      reveal(t, tFrom, tTo, h);
    }
    bar($('.cyan-bar', h), h);
  }

  /* ---------- Portada ---------- */
  function splitText(node) {                     // parte un nodo de texto en palabras y letras
    const chars = [], frag = document.createDocumentFragment();
    node.textContent.split(/\s+/).filter(Boolean).forEach((w, i, arr) => {
      const word = document.createElement('span');
      word.className = 'sp-word';
      Array.from(w.normalize('NFC')).forEach(c => {
        const s = document.createElement('span');
        s.className = 'sp-char'; s.textContent = c;
        word.appendChild(s); chars.push(s);
      });
      frag.appendChild(word);
      if (i < arr.length - 1) frag.appendChild(document.createTextNode(' '));
    });
    return { frag, chars };
  }

  function hero() {
    const badge = $('.hero-badge'), company = $('.hero-company'), title = $('.hero-title');
    const type = $('.hero-type'), items = $$('.hero-meta-item'), btns = $$('.hero-ctas .btn');
    if (!title) return;

    title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
    const chars = [];
    const parts = Array.from(title.childNodes).map(n => n.nodeType === 3 ? n : (n.nodeType === 1 && n.tagName !== 'BR' ? n.firstChild : null));
    parts.forEach(n => {
      if (!n || n.nodeType !== 3 || !n.textContent.trim()) return;
      const r = splitText(n);
      r.chars.forEach(c => chars.push(c));
      n.parentNode.replaceChild(r.frag, n);
    });
    $$('.sp-word', title).forEach(w => w.setAttribute('aria-hidden', 'true'));
    const glint = document.createElement('span');
    glint.className = 'hero-glint';
    glint.setAttribute('aria-hidden', 'true');
    title.appendChild(glint);

    const all = [badge, company, type, glint].concat(chars, items, btns).filter(Boolean);
    all.forEach(e => touched.add(e));
    btns.forEach(b => { b.style.transition = 'none'; });

    // Si hay pantalla de apertura, la entrada de la portada espera a que el sobre se abra
    const wait = !!(FX && FX.introPending());
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, delay: 0.1, paused: wait });
    if (wait) FX.whenOpen(() => tl.play());
    const st = mobile ? 0.03 : 0.045;
    tl.fromTo(badge, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 * D }, 0.1)
      .fromTo(company, { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 * D }, 0.3)
      .fromTo(chars, { yPercent: 55, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8 * D, stagger: st }, 0.5 * D);
    const end = 0.5 * D + chars.length * st;
    const w = title.clientWidth;
    tl.fromTo(glint, { x: 0, opacity: 0 }, { x: w, duration: 1 * D, ease: 'power1.inOut' }, end - 0.25)
      .fromTo(glint, { opacity: 0 }, { opacity: 1, duration: 0.3 * D, immediateRender: false }, end - 0.25)
      .fromTo(glint, { opacity: 1 }, { opacity: 0, duration: 0.35 * D, immediateRender: false }, end - 0.25 + 0.65 * D)
      .fromTo(type, { y: 14, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8 * D }, end - 0.1)
      .fromTo(items, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7 * D, stagger: 0.1 }, '>-0.4')
      .fromTo(btns, { y: 14, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 0.7 * D, stagger: 0.1,
        onComplete() { gsap.set(btns, { clearProps: 'transform,opacity' }); btns.forEach(b => { b.style.transition = ''; }); } }, '>-0.4');
  }

  /* ---------- Secciones ---------- */
  function acerca() {
    const sec = $('#acerca'); if (!sec) return;
    header(sec);
    reveal($('.about-text', sec), { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 1.1 * D }, $('.about-text', sec), { start: 'top 88%' });
    reveal($$('.about-stat', sec), { y: 22, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.8 * D }, $('.about-stats', sec), { start: 'top 90%' });
  }

  function agenda() {
    const sec = $('#agenda'); if (!sec) return;
    header(sec);
    $$('.agenda-item', sec).forEach(it => {
      reveal(it, { x: mobile ? 0 : -26, y: mobile ? 20 : 8, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: 0.9 * D }, it, { start: 'top 88%' });
      reveal($('.agenda-dot', it), { scale: 0 }, { scale: 1, duration: 0.6 * D, ease: 'back.out(2.4)', delay: 0.1 }, it, { start: 'top 88%' });
      const ln = $('.agenda-line', it);
      if (ln) { ln.style.transformOrigin = '50% 0'; reveal(ln, { scaleY: 0 }, { scaleY: 1, duration: 0.9 * D, ease: 'power2.inOut', delay: 0.25 }, it, { start: 'top 88%' }); }
    });
  }

  function speakers() {
    const sec = $('#speakers'); if (!sec) return;
    header(sec);
    $$('.speaker-card', sec).forEach((c, i) => {
      reveal(c, { y: 44, opacity: 0, scale: 0.96 }, { y: 0, opacity: 1, scale: 1, duration: 1 * D, delay: (i % 2) * 0.08 }, c, { start: 'top 88%' });
      const img = $('.speaker-photo img', c);
      if (img) reveal(img, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1 * D, ease: 'power3.inOut', delay: 0.2 }, c, { start: 'top 88%' });
      reveal($$('.speaker-name, .speaker-role, .speaker-talk, .speaker-li', c), { y: 10, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.7 * D, delay: 0.3 }, c, { start: 'top 84%' });
    });
  }

  function galeria() {
    const sec = $('#galeria'); if (!sec) return;
    header(sec);
    $$('.gallery-item', sec).forEach((it, i) => {
      const d = (i % 2) * 0.12;
      reveal(it, { y: 46, opacity: 0, scale: 0.93 }, { y: 0, opacity: 1, scale: 1, duration: 1 * D, delay: d }, it, { start: 'top 88%' });
      const img = $('img', it);
      if (img) reveal(img, { clipPath: 'inset(0% 0% 100% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.3 * D, ease: 'power3.inOut', delay: d + 0.1 }, it, { start: 'top 88%' });
    });
  }

  function venue() {
    const sec = $('#venue'); if (!sec) return;
    header(sec);
    const b = $('.venue-block', sec);
    reveal(b, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 1 * D }, b, { start: 'top 88%' });
    reveal($$('.venue-name, .venue-address, .venue-meta span, .venue-actions .btn-outline-sm', b), { y: 12, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.08, duration: 0.7 * D, delay: 0.3 }, b, { start: 'top 82%' });
    reveal($('.venue-map', b), { clipPath: mobile ? 'inset(0% 0% 100% 0%)' : 'inset(0% 0% 0% 100%)' }, { clipPath: 'inset(0% 0% 0% 0%)', duration: 1.2 * D, ease: 'power3.inOut', delay: 0.25 }, b, { start: 'top 82%' });
  }

  function sponsors() {
    const sec = $('#sponsors'); if (!sec) return;
    header(sec);
    $$('.sponsors-tier', sec).forEach(t => {
      reveal($('.sponsors-tier-label', t), { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7 * D }, t, { start: 'top 90%' });
      reveal($$('.sponsor-logo', t), { y: 20, opacity: 0, scale: 0.92 }, { y: 0, opacity: 1, scale: 1, stagger: 0.12, duration: 0.8 * D, delay: 0.15 }, t, { start: 'top 88%' });
    });
  }

  function registro() {
    const sec = $('#registro'); if (!sec) return;
    header(sec);
    reveal($('.registro-desc', sec), { y: 18, opacity: 0 }, { y: 0, opacity: 1, delay: 0.15 }, $('.registro-desc', sec), { start: 'top 90%' });
    const btns = $$('.btn-calendar, .btn-share, .btn-cyan', sec);
    reveal(btns, { y: 22, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, stagger: 0.12, duration: 0.8 * D, delay: 0.2 }, btns[0], { start: 'top 92%' });

    const wa = $('.btn-cyan', sec);
    if (!wa) return;
    ScrollTrigger.create({ trigger: wa, start: 'top bottom', end: 'bottom top', onToggle: s => wa.classList.toggle('is-pulsing', s.isActive) });
    wa.addEventListener('click', e => {           // destellos al confirmar (no tocan el enlace)
      if (!FX || !FX.canConfetti) return;
      const r = wa.getBoundingClientRect();
      FX.burst(e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2, 'wa');
    });
  }

  function qr() {
    const sec = $('#qr-acceso'); if (!sec) return;
    header(sec);
    const w = $('.qr-image-wrap', sec);
    reveal(w, { scale: 0.9, opacity: 0 }, { scale: 1, opacity: 1, duration: 1 * D }, w, { start: 'top 88%' });
    reveal($('.qr-text', sec), { y: 14, opacity: 0 }, { y: 0, opacity: 1, delay: 0.3 }, w, { start: 'top 80%' });
    const ln = document.createElement('span');     // línea de escaneo, una sola pasada
    ln.className = 'qr-scan'; ln.setAttribute('aria-hidden', 'true');
    w.appendChild(ln); touched.add(ln);
    gsap.timeline({ scrollTrigger: { trigger: w, start: 'top 78%', once: true }, delay: 0.6 })
      .fromTo(ln, { y: 0, opacity: 0 }, { opacity: 1, duration: 0.2 }, 0)
      .to(ln, { y: () => w.clientHeight - 2, duration: 1.4 * D, ease: 'power1.inOut' }, 0)
      .to(ln, { opacity: 0, duration: 0.3 }, '>-0.25');
  }

  function contacto() {
    const sec = $('#contacto'); if (!sec) return;
    header(sec);
    reveal($('.contacto-text', sec), { y: 16, opacity: 0 }, { y: 0, opacity: 1, delay: 0.15 }, $('.contacto-text', sec), { start: 'top 90%' });
    const b = $('.contacto-block .btn', sec);
    if (b) reveal(b, { y: 18, opacity: 0, scale: 0.94 }, { y: 0, opacity: 1, scale: 1, delay: 0.3 }, b, { start: 'top 92%' });
  }

  function planes() {
    const sec = $('#planes'); if (!sec) return;
    header(sec);
    $$('.plan-card', sec).forEach((c, i) => {
      reveal(c, { y: 50, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 1 * D, delay: mobile ? 0 : i * 0.12 }, c, { start: 'top 88%' });
      reveal($$('.plan-features li', c), { x: -10, opacity: 0 }, { x: 0, opacity: 1, stagger: 0.06, duration: 0.6 * D, delay: 0.35 }, c, { start: 'top 80%' });
    });
    reveal($('.planes-contact', sec), { y: 18, opacity: 0 }, { y: 0, opacity: 1 }, $('.planes-contact', sec), { start: 'top 92%' });
  }

  function pie() {
    const f = $('footer'); if (!f) return;
    reveal($$('.footer-logo, .footer-company, .footer-date, .footer-tagline', f), { y: 16, opacity: 0 }, { y: 0, opacity: 1, stagger: 0.12, duration: 0.8 * D }, f, { start: 'top 92%' });
  }

  /* ---------- Arranque con red de seguridad ---------- */
  /* Recalcula ScrollTrigger (agrupado) tras cargar imágenes/fuentes y al girar o redimensionar.
     Los bloques de escenas.js usan gsap.matchMedia: se reconstruyen solos al cambiar la orientación. */
  let rt = 0;
  const queueRefresh = ms => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), ms || 150); };
  let lastW = innerWidth;
  const onSize = () => { if (innerWidth !== lastW) { lastW = innerWidth; queueRefresh(250); } };   // ignora la barra de URL del celular (solo cambia el alto)

  root.classList.add('anim-on');
  try {
    const ctx = { gsap, ScrollTrigger, mobile, lowEnd, lite, D, queueRefresh };
    if (FX) FX.init(ctx);                        // apertura (sobre) y tablero de días
    hero(); acerca(); agenda(); speakers(); galeria(); venue(); sponsors(); registro(); qr(); contacto(); planes(); pie();
    $$('.reveal').forEach(el => { if (!isDone(el)) reveal(el, { y: 26, opacity: 0 }, { y: 0, opacity: 1 }, el, { start: 'top 88%' }); });
    if (FX) FX.scroll(ctx);                      // escena fijada, parallax, separadores, galería con profundidad
    if (document.readyState === 'complete') queueRefresh(100);
    else window.addEventListener('load', () => queueRefresh(100), { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => queueRefresh(50));
    $$('img').forEach(i => { if (!i.complete) i.addEventListener('load', () => queueRefresh(200), { once: true }); });
    window.addEventListener('resize', onSize, { passive: true });
    window.addEventListener('orientationchange', () => setTimeout(onSize, 350), { passive: true });
  } catch (err) {
    // Si algo falla: se deshace todo y vuelve el sistema anterior (CSS), con todo visible.
    window.removeEventListener('resize', onSize);
    if (FX) { try { FX.destroy(); } catch (e) { /* ignora */ } }
    root.classList.remove('anim-on');
    ScrollTrigger.getAll().forEach(t => t.kill());
    gsap.globalTimeline.clear();
    touched.forEach(e => {
      gsap.set(e, { clearProps: CLEAR });
      e.style.transition = '';
    });
    $$('.hero-glint, .qr-scan').forEach(e => e.remove());
    console.warn('[animaciones] desactivadas por error:', err);
  }
})();
