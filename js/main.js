(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Gate ---------- */
  const gate = $('#gate');
  const music = $('#invitationMusic');
  const musicToggle = $('#musicToggle');
  const playMusic = () => music.play().catch(() => {});
  const updateMusicToggle = () => {
    musicToggle.textContent = music.paused ? 'Play music' : 'Pause music';
  };
  ['play', 'pause', 'ended'].forEach(event => music.addEventListener(event, updateMusicToggle));
  musicToggle.addEventListener('click', () => {
    if (music.paused) playMusic();
    else music.pause();
  });

  /* ---------- Automatic scrolling ---------- */
  const autoScrollSpeed = 75; // CSS pixels per second
  const manualScrollKeys = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab', 'Escape'];
  const autoScrollResumeDelay = 300;
  let autoScrollFrame = null;
  let autoScrollResumeTimer = null;
  let autoScrollReady = false;
  let touchHeld = false;
  let mouseHeld = false;

  const startAutoScroll = () => {
    const page = document.scrollingElement;
    let position = Math.max(0, window.scrollY);
    let previousTime;
    const advance = time => {
      const bottom = page.scrollHeight - page.clientHeight;
      if (previousTime !== undefined) {
        const elapsed = Math.min(time - previousTime, 50);
        position = Math.min(bottom, position + autoScrollSpeed * elapsed / 1000);
        window.scrollTo({ top: position, behavior: 'instant' });
      }
      if (position >= bottom) {
        autoScrollFrame = null;
        return;
      }
      previousTime = time;
      autoScrollFrame = requestAnimationFrame(advance);
    };
    autoScrollFrame = requestAnimationFrame(advance);
  };

  const pauseAutoScroll = () => {
    if (autoScrollFrame !== null) cancelAnimationFrame(autoScrollFrame);
    autoScrollFrame = null;
    clearTimeout(autoScrollResumeTimer);
    autoScrollResumeTimer = null;
    if (touchHeld || mouseHeld) return;

    autoScrollResumeTimer = setTimeout(() => {
      autoScrollResumeTimer = null;
      if (autoScrollReady) startAutoScroll();
    }, autoScrollResumeDelay);
  };

  const watchManualScroll = () => {
    const passive = { passive: true, capture: true };
    const updateTouch = event => {
      touchHeld = event.touches.length > 0;
      pauseAutoScroll();
    };
    // Native touch events keep tracking fingers when the browser takes over a swipe.
    for (const type of ['touchstart', 'touchend', 'touchcancel']) {
      window.addEventListener(type, updateTouch, passive);
    }
    window.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'mouse') return;
      mouseHeld = true;
      pauseAutoScroll();
    }, passive);
    const releaseMouse = () => {
      if (!mouseHeld) return;
      mouseHeld = false;
      pauseAutoScroll();
    };
    window.addEventListener('pointerup', releaseMouse, passive);
    window.addEventListener('pointercancel', releaseMouse, passive);
    window.addEventListener('blur', releaseMouse);
    window.addEventListener('wheel', pauseAutoScroll, passive);
    document.addEventListener('keydown', event => {
      if (manualScrollKeys.includes(event.key)) pauseAutoScroll();
    });
    // Wait for momentum or smooth scrolling to settle before taking over.
    window.addEventListener('scroll', () => {
      if (autoScrollReady && autoScrollFrame === null && !touchHeld && !mouseHeld) {
        pauseAutoScroll();
      }
    }, { passive: true });
  };

  let opened = false;
  const openGate = () => {
    if (opened) return;
    opened = true;
    if (music.getAttribute('src')) {
      musicToggle.hidden = false;
      playMusic();
    }
    gate.classList.add('opening');
    document.body.classList.remove('locked');
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (!reduce) watchManualScroll();
    setTimeout(() => {
      gate.classList.add('done');
      if (reduce) return;
      autoScrollReady = true;
      if (!touchHeld && !mouseHeld && autoScrollResumeTimer === null) startAutoScroll();
    }, 2400);
  };
  gate.addEventListener('click', openGate);
  document.addEventListener('keydown', e => {
    if (!opened && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openGate(); }
  });
  $('#gateSeal').focus({ preventScroll: true });

  /* ---------- Reveal on scroll ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: .15 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------- Countdown ---------- */
  const target = new Date(document.body.dataset.date).getTime();
  const pad = n => String(n).padStart(2, '0');
  const tick = () => {
    const d = Math.max(0, target - Date.now());
    $('#cdD').textContent = Math.floor(d / 864e5);
    $('#cdH').textContent = pad(Math.floor(d / 36e5) % 24);
    $('#cdM').textContent = pad(Math.floor(d / 6e4) % 60);
    $('#cdS').textContent = pad(Math.floor(d / 1e3) % 60);
  };
  tick(); setInterval(tick, 1000);

  /* ---------- Scroll-driven bits ---------- */
  const invite = $('#invite');
  const scatter = $$('.sc'), gallery = $('#gallery');
  const scrollCue = $('.scroll-pill');
  let previousScroll = Math.max(0, scrollY);
  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    const currentScroll = Math.max(0, scrollY);
    if (currentScroll !== previousScroll) {
      scrollCue.classList.toggle('is-hidden', currentScroll > previousScroll);
      previousScroll = currentScroll;
    }

    if (!reduce) {
      const ease = t => t * t * (3 - 2 * t);
      const inviteTop = invite.getBoundingClientRect().top;
      const inviteProgress = clamp((vh * .98 - inviteTop) / (vh * .34));
      invite.style.setProperty('--invite-reveal', ease(inviteProgress).toFixed(4));
    }

    const g = gallery.getBoundingClientRect();
    const gp = (g.top + g.height / 2 - vh / 2) / vh;
    scatter.forEach((el, i) => {
      const rot = getComputedStyle(el).getPropertyValue('--r') || '0deg';
      el.style.transform = `translateY(${(gp * (30 + i * 16)).toFixed(1)}px) rotate(${rot})`;
    });
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => { onScroll(); layoutCarousel(); });
  update();

  /* ---------- Petals in event cards ---------- */
  const colors = ['#f08a1a', '#f7b52e', '#d3242f', '#f26b7a'];
  $$('.petals').forEach(box => {
    for (let i = 0; i < 7; i++) {
      const s = document.createElement('i');
      s.className = 'petal';
      const size = 10 + Math.random() * 14;
      s.style.cssText = `left:${Math.random() * 100}%;width:${size}px;height:${size}px;background:${colors[i % colors.length]};` +
        `animation-duration:${7 + Math.random() * 6}s;animation-delay:${-Math.random() * 10}s;opacity:.85`;
      box.appendChild(s);
    }
  });

  /* ---------- Gallery carousel ---------- */
  const slides = $$('.slide'), n = slides.length;
  const stage = $('.car-stage');
  let cur = 0, timer;
  function layoutCarousel() {
    const w = $('#carousel').clientWidth;
    const cw = Math.min(408, w * .6);
    stage.style.setProperty('--cw', cw + 'px');
    slides.forEach((s, i) => {
      let d = ((i - cur) % n + n) % n;
      if (d > n / 2) d -= n;
      s.className = 'slide' + (Math.abs(d) <= 1 ? ` is-${d}` : '');
      const side = Math.abs(d) === 1;
      const x = d * (cw * .98 + 20);
      const sc = d === 0 ? 1 : side ? .72 : .5;
      const dy = d === 0 ? 0 : 40;
      s.style.transform = `translateX(calc(-50% + ${x}px)) translateY(${dy}px) scale(${sc})`;
      s.style.zIndex = 10 - Math.abs(d);
    });
    stage.style.height = (cw * 1.25 + 60) + 'px';
    $('#carCount').textContent = `${cur + 1} / ${n}`;
  }
  const go = d => { cur = (cur + d + n) % n; layoutCarousel(); restart(); };
  const restart = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => go(1), 4500); };
  $('#carPrev').addEventListener('click', () => go(-1));
  $('#carNext').addEventListener('click', () => go(1));
  let sx = null;
  stage.addEventListener('pointerdown', e => sx = e.clientX);
  stage.addEventListener('pointerup', e => { if (sx !== null && Math.abs(e.clientX - sx) > 40) go(e.clientX < sx ? 1 : -1); sx = null; });
  layoutCarousel(); restart();

  /* ---------- Footer branches (blossoms) ---------- */
  $$('.bsvg').forEach(g => {
    const ns = 'http://www.w3.org/2000/svg';
    const mk = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); g.appendChild(e); };
    mk('path', { d: 'M0 30C60 40 110 70 170 150', stroke: '#6b4a2a', 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' });
    mk('path', { d: 'M40 20C70 80 80 140 110 240', stroke: '#6b4a2a', 'stroke-width': 3, fill: 'none', 'stroke-linecap': 'round' });
    const leaf = (x, y, r, c) => mk('ellipse', { cx: x, cy: y, rx: 10, ry: 22, fill: c, transform: `rotate(${r} ${x} ${y})` });
    [[30, 40, 100], [70, 60, 120], [110, 90, 140], [140, 120, 150], [60, 110, 20], [80, 170, 10], [95, 215, 20], [20, 70, 60]]
      .forEach(([x, y, r], i) => leaf(x, y, r, i % 2 ? '#5b7a3a' : '#7d9a4b'));
    [[48, 40], [100, 70], [150, 130], [70, 130], [92, 190]].forEach(([x, y]) => {
      for (let k = 0; k < 5; k++) mk('ellipse', { cx: x, cy: y - 9, rx: 5, ry: 9, fill: '#f3a7b5', transform: `rotate(${k * 72} ${x} ${y})` });
      mk('circle', { cx: x, cy: y, r: 3.5, fill: '#e8c15a' });
    });
  });

  /* ---------- Share / copy ---------- */
  const toast = $('#toast');
  const say = msg => { toast.textContent = msg; toast.classList.add('show'); setTimeout(() => toast.classList.remove('show'), 1800); };
  const copy = async (text, msg) => {
    try { await navigator.clipboard.writeText(text); }
    catch { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); }
    say(msg);
  };
  const url = location.href.split('#')[0];
  const text = `You're invited to Raghav & Siya's wedding! ${url}`;
  $('#copyTag').addEventListener('click', e => {
    copy(e.currentTarget.dataset.tag, 'Hashtag copied');
    $('span', e.currentTarget).textContent = 'Copied!';
    setTimeout(() => $('span', e.currentTarget).textContent = 'Copy hashtag', 1800);
  });
  $('#shCopy').addEventListener('click', () => copy(url, 'Link copied'));
  $('#shWa').href = 'https://wa.me/?text=' + encodeURIComponent(text);
  $('#shMail').href = 'mailto:?subject=' + encodeURIComponent("You're invited to Raghav & Siya's wedding") + '&body=' + encodeURIComponent(text);
  $('#shSms').href = 'sms:?&body=' + encodeURIComponent(text);
  if (navigator.share) {
    const b = $('#shNative'); b.hidden = false;
    b.addEventListener('click', () => navigator.share({ title: 'Raghav & Siya', text: "You're invited to Raghav & Siya's wedding!", url }).catch(() => {}));
  }
})();
