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
     Mixtape — Cheba Warda ×2 and Lartiste, played through YouTube on demand.
     Nothing is fetched from YouTube until you press play.
     ------------------------------------------------------------------------ */
  const TRACKS = {
    galbi: {
      videoId: 'pGTPAaSVrv8',
      title: 'Galbi Khasah Molah',
      artist: 'Cheba Warda',
      side: 'Side A',
      no: 'A1',
      short: 'Warda on',
      desc: 'raï-pop in full bloom — the first song on your tape, and the one you press play on first.',
      url: 'https://www.youtube.com/watch?v=pGTPAaSVrv8'
    },
    gariha: {
      videoId: '1MM-unand7U',
      title: 'Gariha Tebrad',
      artist: 'Cheba Warda × Tchikou 22',
      side: 'Side A',
      no: 'A2',
      short: 'Warda on',
      desc: 'a newer anthem made for singing along badly and joyfully.',
      url: 'https://www.youtube.com/watch?v=1MM-unand7U'
    },
    chocolat: {
      videoId: 'NuXaPB_KWg8',
      title: 'Chocolat',
      artist: 'Lartiste feat. Awa Imani',
      side: 'Side B',
      no: 'B1',
      short: 'Chocolat on',
      desc: 'your chocolat song for the sweet days, served right before the recipe.',
      url: 'https://www.youtube.com/watch?v=NuXaPB_KWg8'
    }
  };

  const Mixtape = (() => {
    const root = $('#mixtape');
    const cassette = $('#cassette');
    const soundBtn = $('#soundBtn');
    const trackToggle = $('#trackToggle');
    const trackTitle = $('#trackTitle');
    const trackSide = $('#trackSide');
    const trackDesc = $('#trackDesc');
    const nowLabel = $('#nowLabel');
    const volumeRange = $('#volumeRange');
    const trackPicks = $$('.track-pick');
    const screenTitle = $('#screenTitle');
    const screenHint = $('#screenHint');
    const screenYt = $('#screenYt');
    const ytLink = $('#ytLink');
    const screenPlayer = $('#screenPlayer');

    let selected = 'galbi';
    let status = 'idle'; // idle · loading · playing · paused · error
    let ended = false;
    let player = null;
    let playerReady = false;
    let loadedId = null;
    let volume = volumeRange ? Number(volumeRange.value) : 80;
    let apiPromise = null;

    function loadApi() {
      if (window.YT && typeof window.YT.Player === 'function') return Promise.resolve(window.YT);
      if (apiPromise) return apiPromise;
      apiPromise = new Promise((resolve, reject) => {
        const previous = window.onYouTubeIframeAPIReady;
        window.onYouTubeIframeAPIReady = () => {
          if (typeof previous === 'function') {
            try { previous(); } catch (e) { /* noop */ }
          }
          resolve(window.YT);
        };
        const tag = document.createElement('script');
        tag.src = 'https://www.youtube.com/iframe_api';
        tag.async = true;
        tag.onerror = () => {
          apiPromise = null;
          reject(new Error('YouTube IFrame API failed to load'));
        };
        document.head.appendChild(tag);
      });
      return apiPromise;
    }

    function setStatus(next) {
      status = next;
      sync();
    }

    function sync() {
      const track = TRACKS[selected];
      const playing = status === 'playing';
      const loading = status === 'loading';

      if (root) {
        root.classList.toggle('is-playing', playing);
        root.classList.toggle('is-loading', loading);
        root.classList.toggle('has-error', status === 'error');
      }
      if (cassette) cassette.classList.toggle('is-playing', playing);

      if (trackTitle) trackTitle.textContent = track.title;
      if (trackDesc) trackDesc.textContent = `${track.artist} — ${track.desc}`;
      if (trackSide) trackSide.textContent = track.side;
      trackPicks.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.track === selected)));

      if (nowLabel) {
        if (status === 'loading') nowLabel.textContent = 'Tuning in on YouTube…';
        else if (status === 'playing') nowLabel.textContent = `Now playing · ${track.no} · ${track.side}`;
        else if (status === 'paused') nowLabel.textContent = ended ? `${track.no} · finished — play it again?` : `Paused · ${track.no} · ${track.side}`;
        else if (status === 'error') nowLabel.textContent = 'The player didn’t load — use the YouTube link';
        else nowLabel.textContent = `${track.side} · ready when you are`;
      }

      if (trackToggle) {
        trackToggle.setAttribute('aria-pressed', String(playing));
        trackToggle.classList.toggle('is-playing', playing);
        const toggleLabel = $('.track-toggle__label', trackToggle);
        if (toggleLabel) toggleLabel.textContent = loading ? 'Loading…' : playing ? 'Pause' : 'Play';
        trackToggle.setAttribute('aria-label', playing ? `Pause — ${track.title}` : loading ? `Loading — ${track.title}` : `Play — ${track.title}`);
      }

      if (soundBtn) {
        soundBtn.setAttribute('aria-pressed', String(playing));
        const btnLabel = $('.sound-btn__text', soundBtn);
        if (btnLabel) btnLabel.textContent = playing ? track.short : loading ? 'Loading…' : status === 'paused' ? 'Paused' : 'Music off';
        soundBtn.setAttribute('aria-label', playing ? `Pause music — ${track.title}` : loading ? 'Music is loading' : status === 'paused' ? `Resume music — ${track.title}` : 'Play the mixtape');
      }

      if (screenTitle) {
        screenTitle.textContent = loading ? 'Tuning in on YouTube…' : status === 'error' ? 'The player didn’t load here.' : `${track.side}, ready when you are`;
      }
      if (screenHint) {
        screenHint.textContent = loading ? 'The first play loads the player from YouTube.' : status === 'error' ? 'No problem — open this one on YouTube instead.' : 'Press play — the video loads from YouTube right here.';
      }
      if (screenYt) {
        screenYt.href = track.url;
        screenYt.hidden = status !== 'error';
      }
      if (ytLink) ytLink.href = track.url;
    }

    function ensureHost() {
      let host = document.getElementById('playerHost');
      if (!host && screenPlayer) {
        host = document.createElement('div');
        host.id = 'playerHost';
        screenPlayer.appendChild(host);
      }
      return host;
    }

    function dropPlayer() {
      if (player && typeof player.destroy === 'function') {
        try { player.destroy(); } catch (e) { /* noop */ }
      }
      player = null;
      playerReady = false;
      loadedId = null;
      if (root) root.classList.remove('has-player');
    }

    function createPlayer() {
      if (!root) return;
      setStatus('loading');
      loadApi().then((YT) => {
        const host = ensureHost();
        if (!host) throw new Error('Player host is missing');
        const startId = TRACKS[selected].videoId;
        loadedId = startId;
        player = new YT.Player(host, {
          host: 'https://www.youtube-nocookie.com',
          videoId: startId,
          playerVars: { autoplay: 1, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3 },
          events: {
            onReady(event) {
              playerReady = true;
              if (typeof event.target.setVolume === 'function') event.target.setVolume(volume);
              const want = TRACKS[selected];
              root.classList.add('has-player');
              root.classList.remove('has-error');
              if (want.videoId !== loadedId) {
                loadedId = want.videoId;
                event.target.loadVideoById(want.videoId);
              } else if (typeof event.target.playVideo === 'function') {
                event.target.playVideo();
              }
            },
            onStateChange(event) {
              const s = event.data;
              if (s === 1) { ended = false; setStatus('playing'); }
              else if (s === 2) { setStatus('paused'); }
              else if (s === 0) { ended = true; setStatus('paused'); }
              else if (s === 3 && status !== 'playing') { setStatus('loading'); }
            },
            onError() {
              dropPlayer();
              setStatus('error');
            }
          }
        });
      }).catch(() => {
        dropPlayer();
        setStatus('error');
      });
    }

    function play() {
      if (status === 'loading' || status === 'playing') return;
      if (!player || status === 'error') {
        dropPlayer();
        ended = false;
        createPlayer();
        return;
      }
      if (!playerReady) {
        setStatus('loading');
        return;
      }
      ended = false;
      if (typeof player.playVideo === 'function') player.playVideo();
    }

    function pause() {
      if (player && playerReady && typeof player.pauseVideo === 'function') player.pauseVideo();
      setStatus('paused');
    }

    function pick(key) {
      if (!TRACKS[key]) return;
      if (key === selected) {
        if (status === 'idle' || status === 'paused' || status === 'error') play();
        return;
      }
      selected = key;
      ended = false;
      if (!player || status === 'error') {
        dropPlayer();
        sync();
        createPlayer();
        return;
      }
      if (playerReady) {
        loadedId = TRACKS[key].videoId;
        setStatus('loading');
        player.loadVideoById(loadedId);
      } else {
        sync();
        setStatus('loading');
      }
    }

    function toggle() {
      if (status === 'playing') pause();
      else if (status !== 'loading') play();
    }

    function setVolume(next) {
      volume = Math.max(0, Math.min(100, next));
      if (player && playerReady) {
        if (typeof player.setVolume === 'function') player.setVolume(volume);
        if (volume === 0) {
          if (typeof player.mute === 'function') player.mute();
        } else if (typeof player.unMute === 'function') {
          player.unMute();
        }
      }
    }

    if (soundBtn) soundBtn.addEventListener('click', toggle);
    if (trackToggle) trackToggle.addEventListener('click', toggle);
    trackPicks.forEach((btn) => {
      btn.addEventListener('click', () => pick(btn.dataset.track));
    });
    if (volumeRange) {
      volumeRange.addEventListener('input', () => setVolume(Number(volumeRange.value)));
    }

    sync();
    return { toggle, pick, play, pause, setVolume };
  })();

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
  const sections = ['hero', 'reader', 'philosopher', 'quiet', 'soundtrack', 'recette', 'year']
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
        return;
      }

      boatSea.classList.remove('is-sailing');
      boatSea.classList.add('is-active');
      void boatSea.offsetWidth;
      boatSea.classList.add('is-sailing');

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
        }

        revealWish(index);
      });
    });
  }

})();
