/* Casa Mika Boracay: site behaviour (no dependencies) */
(() => {
  'use strict';

  const WHATSAPP = '639189347167';
  const EMAIL = 'peachytala@yahoo.com';
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection && navigator.connection.saveData;

  /* ---------- Year ---------- */
  const y = $('#year'); if (y) y.textContent = new Date().getFullYear();

  /* ---------- Sticky header ---------- */
  const header = $('.site-header');
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 40);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- Mobile menu ---------- */
  const toggle = $('.menu-toggle');
  const menu = $('#mobile-menu');
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-hidden', String(!open));
  };
  toggle.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  $$('a', menu).forEach(a => a.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setMenu(false); });

  /* ---------- Active nav link ---------- */
  const navLinks = $$('.nav-links a');
  const sections = navLinks.map(a => $(a.getAttribute('href'))).filter(Boolean);
  if ('IntersectionObserver' in window) {
    const navIO = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        navLinks.forEach(a => a.setAttribute('aria-current', String(a.getAttribute('href') === '#' + en.target.id)));
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(s => navIO.observe(s));
  }

  /* ---------- Scroll reveal ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !reduceMotion) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('is-visible'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    reveals.forEach(el => io.observe(el));
  } else {
    reveals.forEach(el => el.classList.add('is-visible'));
  }

  /* ---------- Video helpers ---------- */
  const addSources = (video, base) => {
    if (video.dataset.loaded) return;
    const canWebm = video.canPlayType('video/webm; codecs="vp9"');
    const list = canWebm ? [['webm', 'video/webm'], ['mp4', 'video/mp4']] : [['mp4', 'video/mp4']];
    list.forEach(([ext, type]) => {
      const s = document.createElement('source'); s.src = `${base}.${ext}`; s.type = type; video.appendChild(s);
    });
    video.dataset.loaded = '1';
    video.load();
  };
  const tryPlay = (video) => { const p = video.play(); if (p && p.catch) p.catch(() => {}); };

  /* Hero video: portrait cut on tall screens, landscape otherwise */
  const hero = $('.hero__video');
  if (hero && !reduceMotion && !saveData) {
    // The poster image is the first paint; the loop fades in once the page is idle.
    const start = () => {
      const portrait = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
      hero.muted = true;
      hero.addEventListener('playing', () => hero.classList.add('is-playing'), { once: true });
      addSources(hero, portrait ? hero.dataset.mobile : hero.dataset.desktop);
      tryPlay(hero);
    };
    const later = () => setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(start, { timeout: 2500 }) : start()), 900);
    if (document.readyState === 'complete') later(); else window.addEventListener('load', later, { once: true });
  }

  /* In-view autoplay clips (evenings section) */
  const inviewVideos = $$('video.autoplay-inview');
  if (inviewVideos.length && 'IntersectionObserver' in window) {
    // Attach posters only when the clip approaches the viewport
    const pio = new IntersectionObserver(entries => {
      entries.forEach(en => { if (en.isIntersecting) { const v = en.target; if (v.dataset.poster) v.poster = v.dataset.poster; pio.unobserve(v); } });
    }, { rootMargin: '600px 0px' });
    inviewVideos.forEach(v => pio.observe(v));
    const vio = new IntersectionObserver(entries => {
      entries.forEach(en => {
        const v = en.target;
        if (en.isIntersecting) {
          if (reduceMotion || saveData) return;
          addSources(v, v.dataset.src); v.muted = true; tryPlay(v);
        } else if (!v.paused) v.pause();
      });
    }, { threshold: 0.35 });
    inviewVideos.forEach(v => vio.observe(v));
  }

  /* ---------- Gallery filter + show more ---------- */
  const grid = $('#gallery-grid');
  const items = $$('.g-item', grid);
  const moreBtn = $('#gallery-more');
  // Show complete rows only: 2 columns on phones, 3 on tablets, 4 on desktop
  const LIMIT = window.matchMedia('(max-width: 759px)').matches ? 10
    : window.matchMedia('(max-width: 1099px)').matches ? 15 : 16;
  let filter = 'all';
  let expanded = false;
  const applyGallery = () => {
    const matching = items.filter(it => filter === 'all' || it.dataset.cat === filter);
    items.forEach(it => { it.hidden = true; });
    matching.forEach((it, i) => { it.hidden = !expanded && i >= LIMIT; });
    moreBtn.hidden = expanded || matching.length <= LIMIT;
  };
  $$('.filters button').forEach(btn => btn.addEventListener('click', () => {
    $$('.filters button').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
    filter = btn.dataset.filter; expanded = false; applyGallery();
  }));
  moreBtn.addEventListener('click', () => { expanded = true; applyGallery(); });
  applyGallery();

  /* ---------- Lightbox ---------- */
  const lb = $('#lightbox');
  const lbMedia = $('#lb-media');
  const lbCaption = $('#lb-caption');
  const lbCount = $('#lb-count');
  const lbPrev = $('#lb-prev');
  const lbNext = $('#lb-next');
  let lbList = [];
  let lbIndex = 0;
  let lastFocus = null;

  const render = () => {
    const it = lbList[lbIndex];
    lbMedia.innerHTML = '';
    let el;
    if (it.type === 'video') {
      el = document.createElement('video');
      el.controls = true; el.playsInline = true; el.muted = !it.audio; el.autoplay = true; el.loop = !it.audio;
      if (it.poster) el.poster = it.poster;
      el.setAttribute('aria-label', it.caption || 'Video');
      addSources(el, it.src);
      const p = el.play();
      // If the browser blocks sound, start muted; the visitor can unmute from the controls
      if (p && p.catch) p.catch(() => { el.muted = true; tryPlay(el); });
    } else {
      el = document.createElement('img');
      el.src = it.src; el.alt = it.alt || it.caption || ''; el.decoding = 'async';
    }
    lbMedia.appendChild(el);
    lbCaption.textContent = it.caption || '';
    lbCount.textContent = lbList.length > 1 ? `${lbIndex + 1} / ${lbList.length}` : '';
    lbPrev.hidden = lbNext.hidden = lbList.length < 2;
    // Preload neighbours
    [lbIndex + 1, lbIndex - 1].forEach(i => { const n = lbList[(i + lbList.length) % lbList.length]; if (n && n.type !== 'video') { const im = new Image(); im.src = n.src; } });
  };
  const openLB = (list, index) => {
    lbList = list; lbIndex = index; lastFocus = document.activeElement;
    render();
    lb.classList.add('is-open'); lb.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    $('#lb-close').focus();
  };
  const closeLB = () => {
    lb.classList.remove('is-open'); lb.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    lbMedia.innerHTML = '';
    if (lastFocus) lastFocus.focus();
  };
  const step = d => { lbIndex = (lbIndex + d + lbList.length) % lbList.length; render(); };

  $('#lb-close').addEventListener('click', closeLB);
  lbPrev.addEventListener('click', () => step(-1));
  lbNext.addEventListener('click', () => step(1));
  lb.addEventListener('click', e => { if (e.target === lb || e.target.id === 'lb-stage') closeLB(); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('is-open')) return;
    if (e.key === 'Escape') closeLB();
    else if (e.key === 'ArrowRight') step(1);
    else if (e.key === 'ArrowLeft') step(-1);
    else if (e.key === 'Tab') { // keep focus inside
      const f = $$('button:not([hidden]), video', lb); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  // Swipe
  let sx = null;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (sx === null) return; const dx = e.changedTouches[0].clientX - sx; sx = null;
    if (Math.abs(dx) > 50 && lbList.length > 1) step(dx < 0 ? 1 : -1);
  });

  const toItem = el => el.dataset.type === 'video'
    ? { type: 'video', src: el.dataset.src, poster: el.dataset.poster, caption: el.dataset.caption, audio: el.dataset.audio === '1' }
    : { type: 'image', src: el.dataset.full, caption: el.dataset.caption, alt: ($('img', el) || {}).alt };

  items.forEach(el => el.addEventListener('click', () => {
    const visible = items.filter(it => !it.hidden);
    openLB(visible.map(toItem), visible.indexOf(el));
  }));
  const noteBtns = $$('[data-note]');
  noteBtns.forEach((el, i) => el.addEventListener('click', () => {
    openLB(noteBtns.map(n => ({ type: 'image', src: n.dataset.note, caption: n.dataset.caption, alt: n.dataset.caption })), i);
  }));
  $$('[data-film]').forEach(el => el.addEventListener('click', () => {
    openLB([{ type: 'video', src: 'assets/video/villa-film', poster: 'assets/video/villa-film-poster.webp', caption: 'A walk through Casa Mika', audio: true }], 0);
  }));

  /* ---------- Booking form → WhatsApp / email ---------- */
  const form = $('#booking-form');
  const ci = $('#checkin');
  const co = $('#checkout');
  const guests = $('#guests');
  const nameEl = $('#name');
  const msgEl = $('#message');
  const err = $('#form-error');
  const nightsEl = $('#nights');

  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const parse = v => { if (!v) return null; const [Y, M, D] = v.split('-').map(Number); return new Date(Y, M - 1, D); };
  const pretty = d => d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const today = new Date(); today.setHours(0, 0, 0, 0);
  ci.min = iso(today);
  const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
  co.min = iso(tomorrow);

  const nights = () => {
    const a = parse(ci.value), b = parse(co.value);
    return a && b ? Math.round((b - a) / 864e5) : 0;
  };
  const updateNights = () => {
    const a = parse(ci.value);
    if (a) { const m = new Date(a); m.setDate(a.getDate() + 1); co.min = iso(m); if (co.value && parse(co.value) <= a) co.value = iso(m); }
    const n = nights();
    nightsEl.textContent = n > 0 ? `${n} night${n > 1 ? 's' : ''}` : '';
  };
  ci.addEventListener('change', () => { updateNights(); if (!co.value) co.focus(); });
  co.addEventListener('change', updateNights);

  $$('[data-step]').forEach(b => b.addEventListener('click', () => {
    const v = Math.min(20, Math.max(1, (parseInt(guests.value, 10) || 1) + Number(b.dataset.step)));
    guests.value = v;
  }));

  const validate = () => {
    const problems = [];
    [ci, co, nameEl, guests].forEach(f => f.removeAttribute('aria-invalid'));
    const a = parse(ci.value), b = parse(co.value);
    if (!a) { problems.push('your check-in date'); ci.setAttribute('aria-invalid', 'true'); }
    else if (a < today) { problems.push('a check-in date from today onward'); ci.setAttribute('aria-invalid', 'true'); }
    if (!b || (a && b <= a)) { problems.push('a check-out date after check-in'); co.setAttribute('aria-invalid', 'true'); }
    if (!(parseInt(guests.value, 10) >= 1)) { problems.push('the number of guests'); guests.setAttribute('aria-invalid', 'true'); }
    if (!nameEl.value.trim()) { problems.push('your name'); nameEl.setAttribute('aria-invalid', 'true'); }
    if (problems.length) {
      err.textContent = `Kindly add ${problems.join(', ')}.`;
      const firstBad = $('[aria-invalid="true"]', form); if (firstBad) firstBad.focus();
      return false;
    }
    err.textContent = '';
    return true;
  };

  const buildMessage = () => {
    const a = parse(ci.value), b = parse(co.value), n = nights();
    const lines = [
      'Hi Casa Mika! 🤍 I’d love to inquire about a stay.',
      '',
      `• Check-in: ${pretty(a)}`,
      `• Check-out: ${pretty(b)} (${n} night${n > 1 ? 's' : ''})`,
      `• Guests: ${parseInt(guests.value, 10)}`,
      `• Name: ${nameEl.value.trim()}`
    ];
    const m = msgEl.value.trim();
    if (m) lines.push('', m);
    lines.push('', 'Could you let me know availability and rates? Thank you!');
    return lines.join('\n');
  };

  let channel = 'whatsapp';
  $$('[data-channel]', form).forEach(b => b.addEventListener('click', () => { channel = b.dataset.channel; }));
  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!validate()) return;
    const text = buildMessage();
    if (channel === 'email') {
      const subject = `Stay inquiry: ${pretty(parse(ci.value))} – ${pretty(parse(co.value))}, ${parseInt(guests.value, 10)} guests`;
      window.location.href = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
    } else {
      const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
      const w = window.open(url, '_blank', 'noopener');
      if (!w) window.location.href = url;
    }
  });

  /* ---------- Floating WhatsApp: hide over the booking card ---------- */
  const wa = $('.wa-float');
  const book = $('#book');
  if (wa && book && 'IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => wa.classList.toggle('is-hidden', en.isIntersecting), { threshold: 0.2 }).observe(book);
  }
})();
