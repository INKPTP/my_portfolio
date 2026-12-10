(() => {
  'use strict';

  const root = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const hasGsap = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
  let lenis = null;
  let menuOpen = false;

  $$('[data-year]').forEach((el) => { el.textContent = new Date().getFullYear(); });

  // Years of experience, counted from first role
  $$('[data-since]').forEach((el) => {
    const [y, m] = el.dataset.since.split('-').map(Number);
    const now = new Date();
    const years = Math.floor((now.getFullYear() - y) + (now.getMonth() + 1 - m) / 12);
    el.dataset.count = String(Math.max(1, years));
  });

  /* ------------------------------------------------------------------
     YAML card: tokenise for highlighting, optionally type it out
     ------------------------------------------------------------------ */
  const yamlEl = $('[data-type]');
  const yamlSrc = yamlEl ? yamlEl.textContent : '';
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));

  function tokenize(src) {
    const segs = [];
    src.split('\n').forEach((line, i, arr) => {
      const m = line.match(/^(\s*-?\s*)([\w.]+)(:)(.*)$/);
      if (m) {
        segs.push({ c: '', t: m[1] }, { c: 'k', t: m[2] }, { c: 'c', t: m[3] }, { c: 's', t: m[4] });
      } else {
        const d = line.match(/^(\s*-\s)(.*)$/);
        if (d) segs.push({ c: 'c', t: d[1] }, { c: 's', t: d[2] });
        else segs.push({ c: '', t: line });
      }
      if (i < arr.length - 1) segs.push({ c: '', t: '\n' });
    });
    return segs;
  }
  const yamlSegs = tokenize(yamlSrc);
  const yamlLen = yamlSegs.reduce((n, s) => n + s.t.length, 0);

  function renderYaml(n, caret) {
    if (!yamlEl) return;
    let out = '';
    let left = n;
    for (const s of yamlSegs) {
      if (left <= 0) break;
      const t = s.t.slice(0, left);
      left -= t.length;
      out += s.c ? `<span class="${s.c}">${esc(t)}</span>` : esc(t);
    }
    yamlEl.innerHTML = out + (caret ? '<span class="caret"></span>' : '');
  }

  /* ------------------------------------------------------------------
     No GSAP (CDN blocked) or reduced motion: show everything, done.
     ------------------------------------------------------------------ */
  if (!hasGsap) {
    root.classList.add('is-loaded', 'js-off');
    renderYaml(yamlLen, false);
    $$('[data-count]').forEach((el) => { el.textContent = el.dataset.count; });
    initMenu();
    initViewer();
    return;
  }

  const { gsap, ScrollTrigger } = window;
  gsap.registerPlugin(ScrollTrigger);

  /* ------------------------------------------------------------------
     Smooth scroll
     ------------------------------------------------------------------ */
  if (!reduced && typeof window.Lenis !== 'undefined') {
    lenis = new window.Lenis({ lerp: 0.09, smoothWheel: true });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  initViewer();

  /* ------------------------------------------------------------------
     Certificate viewer (native <dialog>, animated with WAAPI so it
     also works when GSAP is unavailable)
     ------------------------------------------------------------------ */
  function initViewer() {
    const dlg = $('.viewer');
    const cards = $$('[data-cert]');
    if (!dlg || typeof dlg.showModal !== 'function' || !cards.length) return;

    const inner = $('.viewer__inner', dlg);
    const img = $('.viewer__img', dlg);
    const title = $('.viewer__title', dlg);
    const meta = $('.viewer__meta', dlg);
    const pdf = $('.viewer__pdf', dlg);
    const verify = $('.viewer__verify', dlg);
    const ease = 'cubic-bezier(.22, 1, .36, 1)';
    const full = (c) => `assets/certs/${c.dataset.cert}-certificate.webp`;
    let idx = 0;
    let opener = null;
    let closing = false;

    function fill(i) {
      const c = cards[i];
      const d = c.dataset;
      img.src = full(c);
      img.alt = `${d.issuer} ${d.title} certificate issued to Pratinporn Insorn`;
      title.textContent = d.title;
      meta.textContent = `${d.issuer}. Certified ${d.certified}, valid through ${d.valid}.`;
      pdf.href = c.getAttribute('href');
      verify.href = d.verify;
      verify.querySelector('span').textContent = d.verifyLabel;
    }

    function open(i, from) {
      idx = i; opener = from; closing = false;
      fill(i);
      dlg.showModal();
      root.classList.add('viewer-open');
      if (lenis) lenis.stop();
      if (reduced) return;
      // Grow out of the card that was clicked
      const r = from.getBoundingClientRect();
      const ir = inner.getBoundingClientRect();
      const dx = r.left + r.width / 2 - (ir.left + ir.width / 2);
      const dy = r.top + r.height / 2 - (ir.top + ir.height / 2);
      const s = Math.min(r.width / ir.width, 1);
      inner.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${s})`, opacity: 0.3 }, { transform: 'none', opacity: 1 }],
        { duration: 750, easing: ease },
      );
      $$('.viewer__info > *, .viewer__nav, .viewer__close', dlg).forEach((el, k) => {
        el.animate([{ opacity: 0, translate: '0 16px' }, { opacity: 1, translate: '0 0' }], { duration: 600, delay: 300 + k * 70, easing: ease, fill: 'backwards' });
      });
      try { dlg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, pseudoElement: '::backdrop' }); } catch (_) { /* older browsers */ }
    }

    function close() {
      if (closing) return;
      closing = true;
      if (reduced) { dlg.close(); return; }
      const a = inner.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(40px) scale(.95)' }], { duration: 320, easing: 'ease-in', fill: 'forwards' });
      try { dlg.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, pseudoElement: '::backdrop', fill: 'forwards' }); } catch (_) { /* older browsers */ }
      a.onfinish = () => { dlg.close(); a.cancel(); };
    }

    function go(step) {
      idx = (idx + step + cards.length) % cards.length;
      fill(idx);
      if (reduced) return;
      $('.viewer__figure', dlg).animate(
        [{ opacity: 0, transform: `translateX(${step * 60}px) rotate(${step * 2}deg)` }, { opacity: 1, transform: 'none' }],
        { duration: 600, easing: ease },
      );
      $('.viewer__info', dlg).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, easing: ease });
    }

    cards.forEach((c, i) => {
      c.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        open(i, c);
      });
      c.addEventListener('pointerenter', () => { new Image().src = full(c); }, { once: true });
    });

    $('.viewer__close', dlg).addEventListener('click', close);
    $('.viewer__nav--prev', dlg).addEventListener('click', () => go(-1));
    $('.viewer__nav--next', dlg).addEventListener('click', () => go(1));
    dlg.addEventListener('click', (e) => { if (e.target === dlg) close(); });
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    dlg.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    });
    dlg.addEventListener('close', () => {
      root.classList.remove('viewer-open');
      if (lenis) lenis.start();
      if (opener) opener.focus({ preventScroll: true });
    });
  }

  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      if (id.length < 2) return;
      const el = $(id);
      if (!el) return;
      e.preventDefault();
      closeMenu();
      const target = id === '#top' ? 0 : el;
      if (lenis) lenis.scrollTo(target, { duration: 1.5 });
      else if (target === 0) scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      else el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
      history.replaceState(null, '', id);
    });
  });

  /* ------------------------------------------------------------------
     Split text helpers
     ------------------------------------------------------------------ */
  function splitChars(el) {
    const text = el.textContent;
    el.textContent = '';
    const chars = [];
    for (const ch of text) {
      const s = document.createElement('span');
      s.className = 'char';
      s.textContent = ch === ' ' ? ' ' : ch;
      s.setAttribute('aria-hidden', 'true');
      el.appendChild(s);
      chars.push(s);
    }
    return chars;
  }

  function splitWords(el) {
    const label = el.textContent.trim();
    const words = label.split(/\s+/);
    el.setAttribute('aria-label', label);
    el.innerHTML = words.map((w) => `<span class="word" aria-hidden="true"><span>${esc(w)}</span></span>`).join(' ');
    return $$('.word > span', el);
  }

  /* ------------------------------------------------------------------
     Hero: living network canvas
     ------------------------------------------------------------------ */
  const net = (() => {
    const canvas = $('.hero__net');
    if (!canvas) return { grow: { v: 1 } };
    const ctx = canvas.getContext('2d');
    const state = { grow: { v: reduced ? 1 : 0 } };
    let w = 0, h = 0, dpr = 1, nodes = [], running = true;
    const mouse = { x: -9999, y: -9999, active: false };

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = w * dpr; canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(90, Math.max(28, (w * h) / 16000)));
      nodes = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.25,
        vy: (Math.random() - 0.5) * 0.25,
        r: Math.random() * 2 + 1.2,
        hub: Math.random() < 0.12,
      }));
      if (reduced) draw();
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      const reach = Math.min(170, Math.max(110, w / 9));
      const growR = state.grow.v * Math.hypot(w, h) * 1.05;
      const ox = 0, oy = h; // grows from bottom-left like roots
      const visible = nodes.filter((n) => Math.hypot(n.x - ox, n.y - oy) < growR);

      for (let i = 0; i < visible.length; i++) {
        const a = visible[i];
        for (let j = i + 1; j < visible.length; j++) {
          const b = visible[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < reach) {
            ctx.strokeStyle = `rgba(60,77,62,${(1 - d / reach) * 0.22})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
        if (mouse.active) {
          const d = Math.hypot(a.x - mouse.x, a.y - mouse.y);
          if (d < reach * 1.3) {
            ctx.strokeStyle = `rgba(82,117,83,${(1 - d / (reach * 1.3)) * 0.75})`;
            ctx.lineWidth = 1.4;
            ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
          }
        }
      }
      for (const n of visible) {
        ctx.fillStyle = n.hub ? '#527553' : 'rgba(60,77,62,.55)';
        ctx.beginPath(); ctx.arc(n.x, n.y, n.hub ? n.r + 1.6 : n.r, 0, Math.PI * 2); ctx.fill();
        if (n.hub) {
          ctx.strokeStyle = 'rgba(238,202,193,.9)'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(n.x, n.y, n.r + 5, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }

    function step() {
      if (!running) return;
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy;
        if (mouse.active) {
          const dx = mouse.x - n.x, dy = mouse.y - n.y, d = Math.hypot(dx, dy);
          if (d < 160 && d > 1) { n.x -= (dx / d) * 0.35; n.y -= (dy / d) * 0.35; }
        }
        if (n.x < -20) n.x = w + 20; if (n.x > w + 20) n.x = -20;
        if (n.y < -20) n.y = h + 20; if (n.y > h + 20) n.y = -20;
      }
      draw();
    }

    resize();
    addEventListener('resize', resize);
    if (!reduced) {
      const hero = $('.hero');
      hero.addEventListener('pointermove', (e) => {
        const r = canvas.getBoundingClientRect();
        mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; mouse.active = true;
      });
      hero.addEventListener('pointerleave', () => { mouse.active = false; });
      new IntersectionObserver(([en]) => { running = en.isIntersecting; }).observe(hero);
      gsap.ticker.add(step);
    }
    return state;
  })();

  /* ------------------------------------------------------------------
     Hero blobs: morph + parallax
     ------------------------------------------------------------------ */
  const blobShapes = {
    blush: [
      'M421,93Q556,106,611,226Q666,346,640,476Q614,606,488,669Q362,732,243,660Q124,588,110,456Q96,324,170,208Q244,92,421,93Z',
      'M398,120Q540,80,630,200Q720,320,668,470Q616,620,470,640Q324,660,220,610Q116,560,128,420Q140,280,198,190Q256,100,398,120Z',
      'M440,110Q580,150,620,270Q660,390,610,500Q560,610,450,676Q340,742,226,650Q112,558,140,430Q168,302,226,214Q284,126,440,110Z',
    ],
    sage: [
      'M455,170Q560,230,572,350Q584,470,500,548Q416,626,300,590Q184,554,170,430Q156,306,240,218Q324,130,455,170Z',
      'M430,150Q580,200,590,340Q600,480,520,560Q440,640,320,610Q200,580,190,450Q180,320,226,230Q272,140,430,150Z',
    ],
  };

  if (!reduced) {
    const blush = $('.blob--blush');
    const sage = $('.blob--sage');
    const morph = (el, shapes, dur) => {
      const tl = gsap.timeline({ repeat: -1, yoyo: true, defaults: { duration: dur, ease: 'sine.inOut' } });
      shapes.slice(1).forEach((d) => tl.to(el, { attr: { d } }));
      return tl;
    };
    if (blush) morph(blush, blobShapes.blush, 6);
    if (sage) morph(sage, blobShapes.sage, 7.5);
    gsap.to('.hero__blobs', { rotate: 360, duration: 90, repeat: -1, ease: 'none', transformOrigin: '50% 50%' });

    if (finePointer) {
      const qx = gsap.quickTo('.hero__blobs', 'x', { duration: 1.4, ease: 'power3' });
      const qy = gsap.quickTo('.hero__blobs', 'y', { duration: 1.4, ease: 'power3' });
      addEventListener('pointermove', (e) => {
        qx((e.clientX / innerWidth - 0.5) * -40);
        qy((e.clientY / innerHeight - 0.5) * -40);
      });
    }

    gsap.to('.hero__inner', {
      yPercent: -18, opacity: 0.2, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
    gsap.to('.hero__blobs', {
      scale: 1.25, ease: 'none',
      scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
    });
  }

  /* ------------------------------------------------------------------
     Intro: loader → hero
     ------------------------------------------------------------------ */
  const nameChars = $$('.hero__name .line').flatMap(splitChars);

  function heroIntro() {
    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.to(net.grow, { v: 1, duration: 2.6, ease: 'power2.inOut' }, 0)
      .from('.hero__blobs', { scale: 0.6, opacity: 0, duration: 1.8 }, 0)
      .from(nameChars, { yPercent: 110, rotate: 8, duration: 1.3, stagger: 0.035 }, 0.1)
      .from('.hero__hello', { y: 20, opacity: 0, duration: 1 }, 0.3)
      .from('.wave', { rotate: -6, duration: 1.2, ease: 'elastic.out(1, .4)' }, 0.5)
      .from('.hero__meta > *', { y: 30, opacity: 0, duration: 1.1, stagger: 0.1 }, 0.6)
      .from('.hero__cta .btn', { y: 30, opacity: 0, duration: 1, stagger: 0.1 }, 0.75)
      .from('.nav > *', { y: -30, opacity: 0, duration: 1, stagger: 0.08 }, 0.8)
      .from('.hero__scroll', { opacity: 0, y: -10, duration: 1 }, 1.1)
      .from('.marquee', { yPercent: 100, opacity: 0, duration: 1.2 }, 0.9);
    return tl;
  }

  if (reduced) {
    root.classList.add('is-loaded');
  } else {
    const L = $('.loader');
    const tl = gsap.timeline({
      onComplete: () => { root.classList.add('is-loaded'); ScrollTrigger.refresh(); },
    });
    if (lenis) lenis.stop();
    gsap.set('.loader__word span', { y: 0, yPercent: 110 });
    gsap.set('.loader__curtain', { y: 0, yPercent: 100 });
    tl.to('.loader__word span', { yPercent: 0, duration: 0.9, stagger: 0.08, ease: 'expo.out' }, 0.15)
      .to('.loader__dot', { scale: 1.6, duration: 0.25, yoyo: true, repeat: 1, ease: 'power2.out' }, '-=.2')
      .to('.loader__word span', { yPercent: -110, duration: 0.6, stagger: 0.04, ease: 'expo.in' }, '+=.15')
      .to('.loader__curtain--blush', { yPercent: 0, duration: 0.7, ease: 'expo.inOut' }, '-=.2')
      .to('.loader__curtain--forest', { yPercent: 0, duration: 0.7, ease: 'expo.inOut' }, '-=.55')
      .set(L, { background: 'transparent' })
      .set('.loader__word', { autoAlpha: 0 })
      .to('.loader__curtain--forest', { yPercent: -100, duration: 0.8, ease: 'expo.inOut' })
      .to('.loader__curtain--blush', { yPercent: -100, duration: 0.8, ease: 'expo.inOut' }, '<.1')
      .add(() => { if (lenis) lenis.start(); }, '<')
      .add(heroIntro(), '<.15');
  }

  /* ------------------------------------------------------------------
     Scroll reveals
     ------------------------------------------------------------------ */
  if (!reduced) {
    $$('[data-split]').forEach((el) => {
      const words = splitWords(el);
      gsap.from(words, {
        yPercent: 115, rotate: 4, duration: 1.1, ease: 'expo.out', stagger: 0.06,
        scrollTrigger: { trigger: el, start: 'top 85%' },
      });
    });

    $$('[data-fade]').forEach((el) => {
      gsap.from(el, {
        y: 40, opacity: 0, duration: 1.1, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%' },
      });
    });

    gsap.from('.yaml', {
      clipPath: 'inset(100% 0% 0% 0% round 28px)', y: 60, duration: 1.4, ease: 'expo.out',
      scrollTrigger: { trigger: '.yaml', start: 'top 85%' },
    });

    gsap.from('.stat', {
      y: 50, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.12,
      scrollTrigger: { trigger: '.stats', start: 'top 85%' },
    });

    $$('.job').forEach((job, i) => {
      gsap.from(job.children, {
        x: i % 2 ? 60 : -60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.12,
        scrollTrigger: { trigger: job, start: 'top 80%' },
      });
      gsap.from($$('.job__body li', job), {
        x: 24, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.05,
        scrollTrigger: { trigger: job, start: 'top 70%' },
      });
    });

    $$('.skillset').forEach((set) => {
      gsap.from($$('li', set), {
        scale: 0.6, opacity: 0, y: 20, duration: 0.8, ease: 'back.out(2)', stagger: 0.05,
        scrollTrigger: { trigger: set, start: 'top 85%' },
      });
      gsap.from($('h3', set), {
        y: 30, opacity: 0, duration: 0.9, ease: 'power3.out',
        scrollTrigger: { trigger: set, start: 'top 88%' },
      });
    });

    gsap.from('.cert', {
      y: 120, rotateX: -35, opacity: 0, duration: 1.3, ease: 'expo.out', stagger: 0.12,
      scrollTrigger: { trigger: '.certs__grid', start: 'top 85%' },
    });

    gsap.from('.contact__big', {
      y: 80, opacity: 0, duration: 1.3, ease: 'expo.out',
      scrollTrigger: { trigger: '.contact', start: 'top 75%' },
    });
    gsap.from('.contact__row .btn', {
      y: 40, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.1,
      scrollTrigger: { trigger: '.contact__row', start: 'top 92%' },
    });

    // Sections in blush/dark gently scale in from rounded edges
    $$('.section--dark, .section--blush').forEach((sec) => {
      gsap.fromTo(sec, { borderRadius: '48px 48px 0 0' }, {
        borderRadius: '0px 0px 0 0', ease: 'none',
        scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 30%', scrub: true },
      });
    });
  }

  // Timeline line draws with scroll
  const line = $('.timeline__line span');
  if (line) {
    if (reduced) gsap.set(line, { scaleY: 1 });
    else gsap.to(line, {
      scaleY: 1, ease: 'none',
      scrollTrigger: { trigger: '.timeline', start: 'top 65%', end: 'bottom 65%', scrub: 0.6 },
    });
  }
  $$('.job').forEach((job) => {
    ScrollTrigger.create({
      trigger: job, start: 'top 65%', end: 'bottom 65%',
      toggleClass: { targets: job, className: 'is-active' },
    });
  });

  // Counters
  $$('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    const fmt = (v) => v.toFixed(Number(el.dataset.decimals || 0));
    if (reduced) { el.textContent = fmt(end); return; }
    const o = { v: 0 };
    el.textContent = fmt(0);
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, {
        v: end, duration: 2, ease: 'power3.out',
        onUpdate: () => { el.textContent = fmt(o.v); },
      }),
    });
  });

  // YAML typing
  if (yamlEl) {
    if (reduced) renderYaml(yamlLen, false);
    else {
      renderYaml(0, true);
      const o = { n: 0 };
      ScrollTrigger.create({
        trigger: '.yaml', start: 'top 75%', once: true,
        onEnter: () => gsap.to(o, {
          n: yamlLen, duration: 3.2, ease: 'none', delay: 0.4,
          onUpdate: () => renderYaml(Math.round(o.n), true),
          onComplete: () => renderYaml(yamlLen, true),
        }),
      });
    }
  }

  // Scroll progress bar
  gsap.to('.progress span', {
    scaleX: 1, ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
  });

  /* ------------------------------------------------------------------
     Marquee: loops, speeds up with scroll velocity, flips direction
     ------------------------------------------------------------------ */
  const track = $('.marquee__track');
  if (track) {
    track.innerHTML += track.innerHTML;
    if (!reduced) {
      const loop = gsap.to(track, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
      let dir = 1;
      ScrollTrigger.create({
        trigger: '.marquee', start: 'top bottom', end: 'bottom top',
        onUpdate: (self) => {
          const v = self.getVelocity();
          dir = self.direction;
          gsap.to(loop, { timeScale: dir * (1 + Math.min(Math.abs(v) / 250, 6)), duration: 0.25, overwrite: true });
          gsap.to(loop, { timeScale: dir, duration: 1.2, delay: 0.25, ease: 'power2.out' });
        },
      });
      gsap.fromTo('.marquee', { rotate: -3 }, {
        rotate: 1, ease: 'none',
        scrollTrigger: { trigger: '.marquee', start: 'top bottom', end: 'bottom top', scrub: true },
      });
    }
  }

  /* ------------------------------------------------------------------
     Nav: hide on scroll down, active section indicator
     ------------------------------------------------------------------ */
  const nav = $('.nav');
  const indicator = $('.nav__indicator');
  const links = $$('.nav__links a');

  ScrollTrigger.create({
    start: 'top top', end: 'max',
    onUpdate: (self) => {
      if (menuOpen) return;
      nav.classList.toggle('is-hidden', self.direction === 1 && self.scroll() > 200);
    },
  });

  function setActive(id) {
    links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
    const act = links.find((a) => a.classList.contains('is-active'));
    if (!indicator) return;
    if (!act) { indicator.style.opacity = 0; return; }
    indicator.style.opacity = 1;
    indicator.style.width = `${act.offsetWidth}px`;
    indicator.style.transform = `translateX(${act.offsetLeft}px)`;
  }
  ['about', 'work', 'skills', 'certs', 'contact'].forEach((id) => {
    const sec = document.getElementById(id);
    if (!sec) return;
    ScrollTrigger.create({
      trigger: sec, start: 'top 50%', end: 'bottom 50%',
      onToggle: (self) => { if (self.isActive) setActive(id); },
    });
  });
  ScrollTrigger.create({
    trigger: '.hero', start: 'top top', end: 'bottom 50%',
    onToggle: (self) => { if (self.isActive) setActive(null); },
  });

  /* ------------------------------------------------------------------
     Mobile menu
     ------------------------------------------------------------------ */
  function closeMenu() {
    if (!menuOpen) return;
    toggleMenu(false);
  }
  function toggleMenu(open) {
    const menu = $('#menu');
    const btn = $('.nav__toggle');
    menuOpen = open;
    menu.classList.toggle('is-open', open);
    menu.setAttribute('aria-hidden', String(!open));
    btn.setAttribute('aria-expanded', String(open));
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (lenis) open ? lenis.stop() : lenis.start();
    document.body.style.overflow = open ? 'hidden' : '';
  }
  function initMenu() {
    const btn = $('.nav__toggle');
    if (!btn) return;
    btn.addEventListener('click', () => toggleMenu(!menuOpen));
    $$('#menu a').forEach((a) => a.addEventListener('click', closeMenu));
    addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }
  initMenu();

  /* ------------------------------------------------------------------
     Pointer effects (desktop only)
     ------------------------------------------------------------------ */
  if (finePointer && !reduced) {
    // Custom cursor
    root.classList.add('has-cursor');
    const cursor = $('.cursor');
    const dot = $('.cursor__dot');
    const ring = $('.cursor__ring');
    const dx = gsap.quickTo(dot, 'x', { duration: 0.08 });
    const dy = gsap.quickTo(dot, 'y', { duration: 0.08 });
    const rx = gsap.quickTo(ring, 'x', { duration: 0.45, ease: 'power3' });
    const ry = gsap.quickTo(ring, 'y', { duration: 0.45, ease: 'power3' });
    const darkSel = '.section--dark, .contact, .marquee, .menu, .yaml, .btn--solid';
    let seen = false;
    addEventListener('pointermove', (e) => {
      if (!seen) { seen = true; gsap.set([dot, ring], { x: e.clientX, y: e.clientY }); gsap.to(cursor, { opacity: 1, duration: 0.3 }); }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      const t = e.target;
      cursor.classList.toggle('is-hover', !!t.closest('a, button, [data-tilt], .chips li'));
      cursor.classList.toggle('is-dark', !!t.closest(darkSel));
    });
    addEventListener('pointerdown', () => cursor.classList.add('is-down'));
    addEventListener('pointerup', () => cursor.classList.remove('is-down'));
    document.addEventListener('pointerleave', () => gsap.to(cursor, { opacity: 0, duration: 0.3 }));
    document.addEventListener('pointerenter', () => gsap.to(cursor, { opacity: 1, duration: 0.3 }));

    // Magnetic elements
    $$('.magnetic').forEach((el) => {
      const inner = el.querySelector('span, svg') || el;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        gsap.to(el, { x: x * 0.35, y: y * 0.35, duration: 0.6, ease: 'power3.out' });
        gsap.to(inner, { x: x * 0.15, y: y * 0.15, duration: 0.6, ease: 'power3.out' });
      });
      el.addEventListener('pointerleave', () => {
        gsap.to([el, inner], { x: 0, y: 0, duration: 1, ease: 'elastic.out(1, .35)' });
      });
    });

    // 3D tilt + shine
    $$('[data-tilt]').forEach((el) => {
      const max = el.classList.contains('yaml') ? 5 : 12;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        el.style.setProperty('--mx', `${px * 100}%`);
        el.style.setProperty('--my', `${py * 100}%`);
        gsap.to(el, { rotateY: (px - 0.5) * max, rotateX: (0.5 - py) * max, transformPerspective: 900, duration: 0.6, ease: 'power3.out' });
      });
      el.addEventListener('pointerleave', () => {
        gsap.to(el, { rotateX: 0, rotateY: 0, duration: 1, ease: 'elastic.out(1, .4)' });
      });
    });
  } else if (!reduced) {
    // Touch: fill the contact headline once it is in view
    const big = $('.contact__big a');
    if (big) ScrollTrigger.create({ trigger: big, start: 'top 70%', once: true, onEnter: () => big.classList.add('is-filled') });
  }

  // Fonts change layout: refresh triggers once loaded
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
