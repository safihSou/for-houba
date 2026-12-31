/* ==========================================================================
   For Houba — A New Year's Book of Hours
   Vanilla JS, no dependencies. Everything runs in the browser.
   ========================================================================== */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const body = document.body;

  /* ------------------------------------------------------------------------
     Sound — a soft generated ambient pad + small chimes (no audio files)
     ------------------------------------------------------------------------ */
  const Sound = (() => {
    let ctx = null;
    let master = null;
    let ambient = null;
    let on = false;

    function getCtx() {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }

    function startAmbient() {
      const c = getCtx();
      if (!c) return;
      if (ambient) return;

      master = c.createGain();
      master.gain.value = 0;
      master.connect(c.destination);
      master.gain.linearRampToValueAtTime(0.85, c.currentTime + 2.4);

      const bus = c.createGain();
      bus.gain.value = 0.075;
      const filter = c.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      filter.Q.value = 0.4;
      bus.connect(filter);
      filter.connect(master);

      const voices = [
        { f: 146.83, g: 0.6, type: 'sine', detune: -3 },   // D3
        { f: 220.0, g: 0.42, type: 'sine', detune: 3 },    // A3
        { f: 293.66, g: 0.3, type: 'sine', detune: -4 },   // D4
        { f: 369.99, g: 0.16, type: 'sine', detune: 4 },   // F#4
        { f: 440.0, g: 0.1, type: 'triangle', detune: -5 } // A4
      ];
      const nodes = [];

      voices.forEach((v, i) => {
        const osc = c.createOscillator();
        osc.type = v.type;
        osc.frequency.value = v.f;
        osc.detune.value = v.detune;

        const gain = c.createGain();
        gain.gain.value = v.g * 0.5;

        const lfo = c.createOscillator();
        lfo.frequency.value = 0.045 + i * 0.013;
        const lfoGain = c.createGain();
        lfoGain.gain.value = v.g * 0.28;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);

        osc.connect(gain);
        gain.connect(bus);
        osc.start();
        lfo.start();
        nodes.push(osc, lfo);
      });

      // Very slow filter movement, like a room breathing.
      const filterLfo = c.createOscillator();
      filterLfo.frequency.value = 0.03;
      const filterLfoGain = c.createGain();
      filterLfoGain.gain.value = 170;
      filterLfo.connect(filterLfoGain);
      filterLfoGain.connect(filter.frequency);
      filterLfo.start();
      nodes.push(filterLfo);

      ambient = { master, bus, filter, nodes };
    }

    function stopAmbient() {
      if (!ambient || !ctx) return;
      const a = ambient;
      ambient = null;
      const now = ctx.currentTime;
      try {
        a.master.gain.cancelScheduledValues(now);
        a.master.gain.setValueAtTime(a.master.gain.value, now);
        a.master.gain.linearRampToValueAtTime(0, now + 0.7);
      } catch (e) { /* noop */ }
      window.setTimeout(() => {
        a.nodes.forEach((n) => { try { n.stop(); } catch (e) { /* noop */ } });
        try { a.master.disconnect(); } catch (e) { /* noop */ }
      }, 850);
      master = null;
    }

    function note(freq, when, dur = 2.2, vol = 0.085) {
      if (!on || !ctx) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(g);
      g.connect(master || ctx.destination);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    }

    function chime(kind, n = 0) {
      if (!on) { if (!ctx) return; }
      const c = getCtx();
      if (!c || !on) return;
      const t = c.currentTime + 0.02;
      if (kind === 'open') {
        [293.66, 369.99, 440.0, 587.33].forEach((f, i) => note(f, t + i * 0.11, 2.8, 0.075));
      } else if (kind === 'page') {
        note(587.33, t, 2.4, 0.07);
        note(880.0, t + 0.07, 2.1, 0.035);
      } else if (kind === 'turn') {
        [440.0, 554.37, 659.25].forEach((f, i) => note(f, t + i * 0.08, 2.0, 0.06));
      } else if (kind === 'star') {
        const scale = [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66];
        note(scale[n % scale.length], t, 3.2, 0.075);
        note(scale[n % scale.length] / 2, t, 2.6, 0.04);
        note(scale[n % scale.length] * 1.5, t + 0.1, 2.0, 0.025);
      } else if (kind === 'boat') {
        note(369.99, t, 2.4, 0.055);
        note(440.0, t + 0.16, 2.2, 0.045);
      }
    }

    function toggle() {
      on = !on;
      if (on) startAmbient();
      else stopAmbient();
      return on;
    }

    return { toggle, chime, get on() { return on; } };
  })();

  const soundBtn = $('#soundBtn');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      let nowOn = false;
      try {
        nowOn = Sound.toggle();
      } catch (e) {
        nowOn = false;
      }
      soundBtn.setAttribute('aria-pressed', String(nowOn));
      soundBtn.setAttribute('aria-label', nowOn ? 'Turn ambient sound off' : 'Turn ambient sound on');
      const label = $('.sound-btn__text', soundBtn);
      if (label) label.textContent = nowOn ? 'Sound on' : 'Sound off';
      if (nowOn) Sound.chime('page');
    });
  }

  /* ------------------------------------------------------------------------
     Threshold — opening the book
     ------------------------------------------------------------------------ */
  const threshold = $('#threshold');
  const book = $('#book');
  const openBook = $('#openBook');
  const coveredRegions = [$('.site-head'), $('.rail'), $('main'), $('.foot')].filter(Boolean);
  let isOpen = false;

  function setCoveredInert(inert) {
    coveredRegions.forEach((el) => {
      if (inert) el.setAttribute('inert', '');
      else el.removeAttribute('inert');
    });
  }

  body.classList.add('is-locked');
  if (threshold) {
    setCoveredInert(true);

    function openTheBook() {
      if (isOpen) return;
      isOpen = true;
      body.classList.add('is-locked');
      book.classList.add('is-opening');
      threshold.classList.add('is-opening');

      window.setTimeout(() => {
        threshold.classList.add('is-gone');
        threshold.setAttribute('aria-hidden', 'true');
        setCoveredInert(false);
        body.classList.add('is-open');
        body.classList.remove('is-locked');
        const title = $('#hero-title');
        if (title) title.focus({ preventScroll: true });
        restoreHash();
      }, 700);

      window.setTimeout(() => {
        threshold.hidden = true;
        startDust();
        Sound.chime('open');
      }, 1650);
    }

    function restoreHash() {
      const id = window.location.hash.replace('#', '');
      if (!id) return;
      const target = document.getElementById(id);
      if (target) {
        window.setTimeout(() => target.scrollIntoView({ behavior: 'auto', block: 'start' }), 60);
      }
    }

    if (openBook) openBook.addEventListener('click', openTheBook);
    threshold.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        openTheBook();
      } else if (e.key === 'Tab') {
        // Keep keyboard focus inside the cover until the book is opened.
        e.preventDefault();
        if (openBook) openBook.focus({ preventScroll: true });
      }
    });
    if (openBook) {
      window.requestAnimationFrame(() => {
        try { openBook.focus({ preventScroll: true }); } catch (e) { /* noop */ }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Dust — slow gold motes drifting between background and content
     ------------------------------------------------------------------------ */
  const dustCanvas = $('#dust');
  let dustStarted = false;

  function startDust() {
    if (dustStarted || !dustCanvas) return;
    dustStarted = true;
    const ctx = dustCanvas.getContext('2d');
    if (!ctx) return;

    let w = 0, h = 0, dpr = 1;
    let particles = [];
    let raf = 0;

    function makeParticles() {
      const count = Math.min(64, Math.max(20, Math.floor((w * h) / 28000)));
      particles = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 0.6 + Math.random() * 1.7,
        vx: (Math.random() - 0.5) * 0.16,
        vy: -(0.06 + Math.random() * 0.24),
        a: 0.14 + Math.random() * 0.46,
        phase: Math.random() * Math.PI * 2,
        speed: 0.4 + Math.random() * 1.1,
        warm: Math.random() > 0.26
      }));
    }

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      dustCanvas.width = Math.round(w * dpr);
      dustCanvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (!particles.length) makeParticles();
      if (reducedMotion) draw(0);
    }

    function draw(time) {
      ctx.clearRect(0, 0, w, h);
      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx + Math.sin(time * 0.0002 + p.phase) * 0.06;
          p.y += p.vy;
          if (p.y < -10) { p.y = h + 8; p.x = Math.random() * w; }
          if (p.x < -10) p.x = w + 8;
          if (p.x > w + 10) p.x = -8;
        }
        const twinkle = 0.55 + 0.45 * Math.sin(time * 0.001 * p.speed + p.phase);
        const alpha = p.a * twinkle;
        ctx.beginPath();
        ctx.fillStyle = p.warm
          ? `rgba(244, 212, 152, ${alpha.toFixed(3)})`
          : `rgba(255, 246, 228, ${alpha.toFixed(3)})`;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    function loop(time) {
      draw(time);
      raf = window.requestAnimationFrame(loop);
    }

    resize();
    if (!reducedMotion) raf = window.requestAnimationFrame(loop);

    window.addEventListener('resize', () => {
      window.clearTimeout(startDust._t);
      startDust._t = window.setTimeout(resize, 180);
    });

    document.addEventListener('visibilitychange', () => {
      if (reducedMotion) return;
      if (document.hidden) {
        window.cancelAnimationFrame(raf);
      } else {
        window.cancelAnimationFrame(raf);
        raf = window.requestAnimationFrame(loop);
      }
    });
  }

  /* ------------------------------------------------------------------------
     Reveal on scroll
     ------------------------------------------------------------------------ */
  const revealEls = $$('.reveal');
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  } else {
    const revealObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ------------------------------------------------------------------------
     Scroll: header state, progress, rail, gentle parallax
     ------------------------------------------------------------------------ */
  const siteHead = $('#siteHead');
  const progressBar = $('#progressBar');
  const railLinks = $$('.rail__link');
  const sections = ['hero', 'reader', 'philosopher', 'quiet', 'year']
    .map((id) => document.getElementById(id))
    .filter(Boolean);
  const parallaxItems = $$('.parallax');
  let scrollTicking = false;

  function updateOnScroll() {
    scrollTicking = false;
    const y = window.scrollY || window.pageYOffset || 0;
    const viewport = window.innerHeight;

    if (siteHead) siteHead.classList.toggle('is-scrolled', y > 48);

    if (progressBar) {
      const max = document.documentElement.scrollHeight - viewport;
      const p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progressBar.style.transform = `scaleX(${p.toFixed(4)})`;
    }

    if (railLinks.length) {
      let activeId = sections.length ? sections[0].id : 'hero';
      const marker = y + viewport * 0.42;
      for (const sec of sections) {
        if (sec.offsetTop <= marker) activeId = sec.id;
      }
      railLinks.forEach((link) => {
        link.classList.toggle('is-active', link.dataset.rail === activeId);
      });
    }

    if (!reducedMotion) {
      for (const item of parallaxItems) {
        const rect = item.getBoundingClientRect();
        if (rect.bottom < -80 || rect.top > viewport + 80) continue;
        const img = $('img', item);
        if (!img) continue;
        const rel = (rect.top + rect.height / 2 - viewport / 2) / viewport;
        const py = Math.max(-15, Math.min(15, rel * -26));
        img.style.setProperty('--py', `${py.toFixed(2)}px`);
      }
    }
  }

  function requestScrollUpdate() {
    if (scrollTicking) return;
    scrollTicking = true;
    window.requestAnimationFrame(updateOnScroll);
  }
  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate);
  updateOnScroll();

  /* ------------------------------------------------------------------------
     The old shelf — pull a book, open a folio
     ------------------------------------------------------------------------ */
  const spines = $$('.spine');
  const folio = $('#folio');
  const folioEmpty = $('#folioEmpty');
  const folioPages = $$('.folio__page');

  spines.forEach((spine) => {
    spine.addEventListener('click', () => {
      const story = spine.dataset.story;
      const wasOpen = spine.getAttribute('aria-expanded') === 'true';

      spines.forEach((s) => s.setAttribute('aria-expanded', 'false'));
      folioPages.forEach((p) => { p.hidden = p.dataset.page !== story || wasOpen; });

      if (wasOpen) {
        if (folioEmpty) folioEmpty.hidden = false;
        return;
      }

      if (folioEmpty) folioEmpty.hidden = true;
      spine.setAttribute('aria-expanded', 'true');
      Sound.chime('page');

      if (window.innerWidth <= 760 && folio) {
        window.setTimeout(() => {
          const rect = folio.getBoundingClientRect();
          if (rect.top > window.innerHeight - 120 || rect.bottom < 100) {
            folio.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
          }
        }, 80);
      }
    });
  });

  /* ------------------------------------------------------------------------
     The Quiet Oracle — turning the wheel
     ------------------------------------------------------------------------ */
  const oracle = $('#oracle');
  const oracleBtn = $('#oracleBtn');
  const oracleQuote = $('#oracleQuote');
  const oracleAuthor = $('#oracleAuthor');
  const oracleWish = $('#oracleWish');
  const oraclePlate = $('.oracle__plate');
  const oracles = [
    {
      quote: 'The soul becomes dyed with the colour of its thoughts.',
      author: 'Marcus Aurelius',
      source: 'Meditations, V.16',
      wish: 'May you be the one who decides which thoughts get to stay.'
    },
    {
      quote: 'Men are disturbed not by things, but by the views which they take of them.',
      author: 'Epictetus',
      source: 'Enchiridion, V',
      wish: 'May other people’s opinions be weather to you, not climate.'
    },
    {
      quote: 'We suffer more often in imagination than in reality.',
      author: 'Seneca',
      source: 'Letters to Lucilius, XIII',
      wish: 'May your imagination spend its energy on books and dreams — not on fears.'
    },
    {
      quote: 'Nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul.',
      author: 'Marcus Aurelius',
      source: 'Meditations, IV.3',
      wish: 'May you carry a quiet room inside you that no one else can lock.'
    }
  ];
  let oracleIndex = 0;
  let oracleTimer = null;

  if (oraclePlate) oraclePlate.setAttribute('aria-live', 'polite');

  if (oracleBtn && oracle) {
    oracleBtn.addEventListener('click', () => {
      if (oracle.classList.contains('is-swapping')) return;
      oracle.classList.add('is-swapping');
      Sound.chime('turn');

      const reveal = () => {
        let next = oracleIndex;
        while (next === oracleIndex) next = Math.floor(Math.random() * oracles.length);
        oracleIndex = next;
        const o = oracles[oracleIndex];
        if (oracleQuote) oracleQuote.textContent = `“${o.quote}”`;
        if (oracleAuthor) oracleAuthor.innerHTML = `${o.author} · <span>${o.source}</span>`;
        if (oracleWish) oracleWish.textContent = o.wish;
        oracle.classList.remove('is-swapping');
      };

      window.clearTimeout(oracleTimer);
      oracleTimer = window.setTimeout(reveal, reducedMotion ? 0 : 290);
    });
  }

  /* ------------------------------------------------------------------------
     Breathe with the tide
     ------------------------------------------------------------------------ */
  const breath = $('#breath');
  const breathOrb = $('#breathOrb');
  const breathPhase = $('#breathPhase');
  const breathCycle = $('#breathCycle');
  const breathDesc = $('#breathDesc');
  const breathBtn = $('#breathBtn');

  if (breath && breathBtn) {
    const PHASES = [
      { key: 'in',   label: 'Breathe in', cycle: 'in for four',   ms: 4000, desc: 'In through the nose, slowly — four gentle counts.' },
      { key: 'hold', label: 'Hold',       cycle: 'stay for four',  ms: 4000, desc: 'Stay soft. Nothing to do for four counts.' },
      { key: 'out',  label: 'Let go',     cycle: 'out for six',    ms: 6000, desc: 'Out through the mouth, longer than the in-breath — six counts.' }
    ];
    const IDLE_DESC = 'Four counts in, four to hold, six to let go. Follow the circle, or simply close your eyes and listen to your own breathing.';
    const DONE_DESC = 'That’s it. Nothing has to be solved tonight. Carry this steadiness with you.';
    let breathRunning = false;
    let breathTimer = null;
    let breathCycleNo = 1;
    let breathDone = false;

    function resetBreath(desc, phase, cycleText, label) {
      breath.classList.remove('is-in', 'is-hold', 'is-out', 'is-on');
      if (breathPhase) breathPhase.textContent = phase;
      if (breathCycle) breathCycle.textContent = cycleText;
      if (breathDesc) breathDesc.textContent = desc;
      if (breathBtn) {
        breathBtn.textContent = label;
        breathBtn.setAttribute('aria-pressed', 'false');
      }
    }

    function runPhase(index) {
      if (!breathRunning) return;
      const p = PHASES[index];
      breath.classList.remove('is-in', 'is-hold', 'is-out');
      // Force a style flush so the orb animates from its previous scale each phase.
      void breathOrb.offsetWidth;
      breath.classList.add('is-on', `is-${p.key}`);
      if (breathPhase) breathPhase.textContent = p.label;
      if (breathCycle) breathCycle.textContent = `${p.cycle} · ${breathCycleNo}/3`;
      if (breathDesc) breathDesc.textContent = p.desc;

      breathTimer = window.setTimeout(() => {
        if (!breathRunning) return;
        if (index < PHASES.length - 1) {
          runPhase(index + 1);
        } else if (breathCycleNo < 3) {
          breathCycleNo += 1;
          runPhase(0);
        } else {
          finishBreath();
        }
      }, p.ms);
    }

    function startBreath() {
      breathRunning = true;
      breathDone = false;
      breathCycleNo = 1;
      if (breathBtn) {
        breathBtn.textContent = 'Stop for now';
        breathBtn.setAttribute('aria-pressed', 'true');
      }
      runPhase(0);
    }

    function stopBreath(toIdle = true) {
      breathRunning = false;
      window.clearTimeout(breathTimer);
      if (toIdle) resetBreath(IDLE_DESC, 'breathe', '3 slow cycles', 'Begin the ritual');
    }

    function finishBreath() {
      breathRunning = false;
      breathDone = true;
      breath.classList.remove('is-in', 'is-hold', 'is-out', 'is-on');
      if (breathPhase) breathPhase.textContent = 'You’re here';
      if (breathCycle) breathCycle.textContent = 'that is enough';
      if (breathDesc) breathDesc.textContent = DONE_DESC;
      if (breathBtn) {
        breathBtn.textContent = 'Once more';
        breathBtn.setAttribute('aria-pressed', 'false');
      }
    }

    breathBtn.addEventListener('click', () => {
      if (breathRunning) {
        stopBreath(true);
      } else {
        startBreath();
      }
    });
  }

  /* ------------------------------------------------------------------------
     Set a worry adrift (stays in the browser; nothing is stored or sent)
     ------------------------------------------------------------------------ */
  const boatForm = $('#boatForm');
  const worryInput = $('#worryInput');
  const boatSea = $('#boatSea');
  const boatMsg = $('#boatMsg');

  if (boatForm && worryInput && boatSea) {
    let sailTimer = null;
    let msgTimer = null;
    let endTimer = null;

    const clearBoatTimers = () => {
      window.clearTimeout(sailTimer);
      window.clearTimeout(msgTimer);
      window.clearTimeout(endTimer);
    };

    boatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = worryInput.value.trim();

      if (!text) {
        if (boatMsg) boatMsg.textContent = 'Even one word is enough — or simply breathe.';
        worryInput.focus();
        return;
      }

      worryInput.value = '';
      clearBoatTimers();
      if (boatMsg) boatMsg.textContent = '';

      if (reducedMotion) {
        if (boatMsg) boatMsg.textContent = 'Folded and set on the tide. You don’t have to carry it tonight.';
        Sound.chime('boat');
        return;
      }

      boatSea.classList.remove('is-sailing');
      boatSea.classList.add('is-active');
      void boatSea.offsetWidth;
      boatSea.classList.add('is-sailing');
      Sound.chime('boat');

      msgTimer = window.setTimeout(() => {
        if (boatMsg) boatMsg.textContent = 'It’s on the tide now. You can set it down too.';
      }, 900);

      endTimer = window.setTimeout(() => {
        boatSea.classList.remove('is-sailing');
        window.setTimeout(() => boatSea.classList.remove('is-active'), 500);
      }, 7500);
    });
  }

  /* ------------------------------------------------------------------------
     Six stars for the new year
     ------------------------------------------------------------------------ */
  const constellation = $('#constellation');
  const wishCard = $('#wish');
  const wishCount = $('#wishCount');
  const wishLabel = $('#wishLabel');
  const wishText = $('#wishText');
  const wishHint = $('#wishHint');
  const wishLink = $('#wishLink');
  const starNodes = $$('.star-node');
  const starEdges = $$('.starmap__edges path');

  const WISHES = [
    {
      label: 'For your studies',
      text: 'May the pages you study feel less like walls and more like doors — and may steady effort bring you results that finally match how hard you’ve worked.'
    },
    {
      label: 'For your reading',
      text: 'May you always have a book within reach, a long unhurried evening to keep it company, and a story that arrives exactly when you need it.'
    },
    {
      label: 'For your thoughts',
      text: 'May your own voice grow clearer each time you listen to it — and louder than the noise that tries to decide things for you.'
    },
    {
      label: 'For your calm',
      text: 'May you meet your own mind with patience. You are allowed to be a work in progress and still be proud of where you are.'
    },
    {
      label: 'For your courage',
      text: 'May you trust what you know, ask for what you need, and remember that one difficult day is never the whole story.'
    },
    {
      label: 'For the year ahead',
      text: 'May it be gentle where it can be, interesting where it can’t, and full of the people and pages that make you feel most like yourself.'
    }
  ];

  if (constellation && wishCard && starNodes.length) {
    const lit = new Set();
    let swapTimer = null;

    starNodes.forEach((node) => node.setAttribute('aria-pressed', 'false'));

    function updateEdges() {
      starEdges.forEach((edge) => {
        const [a, b] = (edge.dataset.edge || '').split('-').map(Number);
        edge.classList.toggle('is-lit', lit.has(a) && lit.has(b));
      });
    }

    function checkComplete() {
      const complete = lit.size === WISHES.length;
      constellation.classList.toggle('is-complete', complete);
      wishCard.classList.toggle('is-complete', complete);
      if (complete) {
        if (wishLink) wishLink.hidden = false;
        if (wishHint) wishHint.textContent = 'a whole constellation, just for you.';
      }
    }

    function revealWish(index) {
      const w = WISHES[index];
      if (!w) return;
      wishCard.classList.add('is-switching');

      window.clearTimeout(swapTimer);
      swapTimer = window.setTimeout(() => {
        if (wishLabel) wishLabel.textContent = w.label;
        if (wishText) wishText.textContent = w.text;
        wishCard.classList.remove('is-switching');
      }, reducedMotion ? 0 : 240);
    }

    starNodes.forEach((node) => {
      node.addEventListener('click', () => {
        const index = Number(node.dataset.wish);
        if (!Number.isFinite(index) || !WISHES[index]) return;

        const isNew = !lit.has(index);
        if (isNew) {
          lit.add(index);
          node.classList.add('is-lit');
          node.setAttribute('aria-pressed', 'true');
          if (wishCount) wishCount.textContent = String(lit.size);
          updateEdges();
          checkComplete();
          Sound.chime('star', lit.size - 1);
        }

        revealWish(index);
      });
    });
  }

})();
