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
     Sound — original music synthesized live in the browser (no audio files)
     Tracks: 'rai' (Raï for Houba) · 'chocolat' (Chocolat bounce) · 'hours' (Quiet Hours)
     ------------------------------------------------------------------------ */
  const Sound = (() => {
    const SEMI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    function hz(name) {
      const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
      if (!m) return 440;
      const semis = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
      return 440 * Math.pow(2, ((Number(m[3]) + 1) * 12 + semis - 69) / 12);
    }

    const CHIME_SETS = {
      rai: {
        open: [587.33, 698.46, 880.0, 1174.66],
        page: [587.33, 880.0],
        turn: [523.25, 587.33, 698.46],
        star: [587.33, 698.46, 783.99, 880.0, 932.33, 1174.66],
        boat: [698.46, 880.0]
      },
      chocolat: {
        open: [523.25, 698.46, 880.0, 1046.5],
        page: [698.46, 1046.5],
        turn: [587.33, 698.46, 880.0],
        star: [523.25, 698.46, 783.99, 880.0, 1046.5, 1174.66],
        boat: [698.46, 880.0]
      },
      hours: {
        open: [293.66, 369.99, 440.0, 587.33],
        page: [587.33, 880.0],
        turn: [440.0, 554.37, 659.25],
        star: [587.33, 659.25, 739.99, 880.0, 987.77, 1174.66],
        boat: [369.99, 440.0]
      }
    };

    let ctx = null;
    let master = null;
    let chimeOut = null;
    let noise = null;
    let current = null;
    let selected = 'rai';
    let on = false;
    let volume = 0.8;
    let suspendTimer = 0;
    const listeners = new Set();

    function emit() {
      listeners.forEach((fn) => { try { fn(); } catch (e) { /* noop */ } });
    }

    function getCtx() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try {
        if (!ctx) {
          ctx = new AC();
          master = ctx.createGain();
          master.gain.value = volume;
          master.connect(ctx.destination);
          chimeOut = ctx.createGain();
          chimeOut.gain.value = 1;
          chimeOut.connect(master);
        }
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        return ctx;
      } catch (e) {
        return null;
      }
    }

    /* --- small synth kit -------------------------------------------------- */
    function env(peak, t, attack, decay) {
      const g = ctx.createGain();
      const p = Math.max(peak, 0.0002);
      const a = Math.max(attack, 0.001);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(p, t + a);
      g.gain.exponentialRampToValueAtTime(0.0001, t + a + Math.max(decay, 0.01));
      return g;
    }

    function makeNoise(t, dur) {
      if (!noise) {
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
      }
      const src = ctx.createBufferSource();
      src.buffer = noise;
      src.loop = true;
      src.start(t, Math.random() * 0.8);
      src.stop(t + dur + 0.06);
      return src;
    }

    function doum(bus, t, vol) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(155, t);
      o.frequency.exponentialRampToValueAtTime(57, t + 0.12);
      const g = env(vol, t, 0.005, 0.26);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.36);
    }

    function thump(bus, t, vol) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(118, t);
      o.frequency.exponentialRampToValueAtTime(46, t + 0.1);
      const g = env(vol, t, 0.004, 0.2);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.3);
    }

    function tek(bus, t, vol, bright = 1) {
      const src = makeNoise(t, 0.08);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3400 * bright;
      bp.Q.value = 2.2;
      const g1 = env(vol, t, 0.002, 0.05);
      src.connect(bp);
      bp.connect(g1);
      g1.connect(bus);

      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(920 * bright, t);
      o.frequency.exponentialRampToValueAtTime(640 * bright, t + 0.04);
      const g2 = env(vol * 0.55, t, 0.002, 0.045);
      o.connect(g2);
      g2.connect(bus);
      o.start(t);
      o.stop(t + 0.1);
    }

    function shaker(bus, t, vol, dur = 0.036) {
      const src = makeNoise(t, dur);
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 5600;
      const g = env(vol, t, 0.004, dur);
      src.connect(hp);
      hp.connect(g);
      g.connect(bus);
    }

    function riq(bus, t, vol) {
      const src = makeNoise(t, 0.14);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 6200;
      bp.Q.value = 0.7;
      const g = env(vol, t, 0.004, 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(bus);

      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 4180;
      const og = env(vol * 0.1, t, 0.003, 0.08);
      o.connect(og);
      og.connect(bus);
      o.start(t);
      o.stop(t + 0.14);
    }

    function clap(bus, t, vol) {
      const src = makeNoise(t, 0.22);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500;
      bp.Q.value = 0.9;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      [0, 0.013, 0.027].forEach((off, i) => {
        const last = i === 2;
        g.gain.setValueAtTime(vol * (last ? 1 : 0.6), t + off);
        g.gain.exponentialRampToValueAtTime(0.0001, t + off + (last ? 0.13 : 0.022));
      });
      src.connect(bp);
      bp.connect(g);
      g.connect(bus);
    }

    function woodblock(bus, t, freq, vol) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      o.frequency.exponentialRampToValueAtTime(freq * 0.86, t + 0.03);
      const g = env(vol, t, 0.0015, 0.07);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + 0.1);

      const src = makeNoise(t, 0.03);
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = freq * 2.4;
      bp.Q.value = 3;
      const ng = env(vol * 0.35, t, 0.001, 0.028);
      src.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
    }

    function bass(bus, t, freq, dur, vol) {
      const o = ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      lp.Q.value = 0.6;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.014);
      g.gain.exponentialRampToValueAtTime(Math.max(vol * 0.7, 0.0002), t + 0.014 + dur * 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
      o.connect(lp);
      lp.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + dur + 0.08);
    }

    function pluck(bus, t, freq, vol, dur, bright) {
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, t);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(freq, t);
      o2.detune.value = 4;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.6;
      lp.frequency.setValueAtTime(bright, t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(500, bright * 0.28), t + dur);
      const g = env(vol, t, 0.004, dur);
      o.connect(lp);
      o2.connect(lp);
      lp.connect(g);
      g.connect(bus);
      o.start(t);
      o2.start(t);
      o.stop(t + dur + 0.06);
      o2.stop(t + dur + 0.06);
    }

    function accordion(bus, t, freqs, dur, vol) {
      const end = t + dur;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1500;
      lp.Q.value = 0.7;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(1, t + 0.016);
      g.gain.setValueAtTime(1, Math.max(t + 0.02, end - 0.05));
      g.gain.linearRampToValueAtTime(0.0001, end + 0.06);
      lp.connect(g);
      g.connect(bus);
      freqs.forEach((f) => {
        [-5, 5].forEach((cents) => {
          const o = ctx.createOscillator();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(f, t);
          o.detune.value = cents;
          const og = ctx.createGain();
          og.gain.value = vol;
          o.connect(og);
          og.connect(lp);
          o.start(t);
          o.stop(end + 0.09);
        });
      });
    }

    function pad(bus, t, freqs, dur, vol) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 900;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(1, t + 0.3);
      g.gain.setValueAtTime(1, Math.max(t + 0.35, t + dur - 0.22));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.18);
      lp.connect(g);
      g.connect(bus);
      freqs.forEach((f) => {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.setValueAtTime(f, t);
        o.detune.value = (Math.random() - 0.5) * 8;
        const og = ctx.createGain();
        og.gain.value = vol;
        o.connect(og);
        og.connect(lp);
        o.start(t);
        o.stop(t + dur + 0.24);
      });
    }

    function lead(bus, t, freq, dur, vol, scoop) {
      const end = t + Math.max(dur, 0.12);
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      const f1 = ctx.createBiquadFilter();
      f1.type = 'lowpass';
      f1.Q.value = 1.3;
      if (scoop) {
        o1.frequency.setValueAtTime(freq * 0.935, t);
        o2.frequency.setValueAtTime(freq * 0.935, t);
        o1.frequency.exponentialRampToValueAtTime(freq, t + 0.085);
        o2.frequency.exponentialRampToValueAtTime(freq, t + 0.085);
      } else {
        o1.frequency.setValueAtTime(freq, t);
        o2.frequency.setValueAtTime(freq, t);
      }
      o1.detune.value = -3;
      o2.detune.value = 3;
      f1.frequency.setValueAtTime(1050, t);
      f1.frequency.linearRampToValueAtTime(2300, t + 0.06);
      f1.frequency.exponentialRampToValueAtTime(1250, end + 0.04);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.035);
      g.gain.linearRampToValueAtTime(vol * 0.82, end - 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, end + 0.1);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 5.3;
      const lg = ctx.createGain();
      lg.gain.setValueAtTime(0, t);
      lg.gain.linearRampToValueAtTime(6.5, t + 0.22);
      lfo.connect(lg);
      lg.connect(o1.detune);
      lg.connect(o2.detune);
      o1.connect(f1);
      o2.connect(f1);
      f1.connect(g);
      g.connect(bus);
      o1.start(t);
      o2.start(t);
      lfo.start(t);
      o1.stop(end + 0.16);
      o2.stop(end + 0.16);
      lfo.stop(end + 0.16);
    }

    function marimba(bus, t, freq, vol, dur) {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, t);
      const g = env(vol, t, 0.003, dur);
      o.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + dur + 0.06);

      const o2 = ctx.createOscillator();
      o2.type = 'sine';
      o2.frequency.setValueAtTime(freq * 4, t);
      const g2 = env(vol * 0.18, t, 0.002, Math.min(0.06, dur * 0.4));
      o2.connect(g2);
      g2.connect(bus);
      o2.start(t);
      o2.stop(t + 0.12);
    }

    function reed(bus, t, freq, dur, vol) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(freq, t);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1250;
      lp.Q.value = 0.8;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.018);
      g.gain.setValueAtTime(vol * 0.86, Math.max(t + 0.022, t + dur - 0.02));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
      o.connect(lp);
      lp.connect(g);
      g.connect(bus);
      o.start(t);
      o.stop(t + dur + 0.09);
    }

    /* --- step sequencer ---------------------------------------------------- */
    function startClock(bpm, onStep) {
      const stepDur = 60 / bpm / 4;
      const LOOKAHEAD = 0.55;
      let step = 0;
      let nextTime = ctx.currentTime + 0.16;
      let alive = true;
      const tick = () => {
        if (!alive) return;
        const horizon = ctx.currentTime + LOOKAHEAD;
        while (nextTime < horizon) {
          onStep(step, nextTime, stepDur);
          step += 1;
          nextTime += stepDur;
        }
      };
      tick();
      const timer = window.setInterval(tick, 60);
      return () => {
        alive = false;
        window.clearInterval(timer);
      };
    }

    /* --- Track A: Raï for Houba (D Phrygian, 96 bpm, 8-bar loop) ----------- */
    function playRai(bus) {
      const leadIn = ctx.createGain();
      const delay = ctx.createDelay(1.2);
      delay.delayTime.value = (60 / 96 / 4) * 3;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1600;
      const fb = ctx.createGain();
      fb.gain.value = 0.22;
      const wet = ctx.createGain();
      wet.gain.value = 0.22;
      leadIn.connect(bus);
      leadIn.connect(delay);
      delay.connect(damp);
      damp.connect(wet);
      wet.connect(bus);
      damp.connect(fb);
      fb.connect(delay);

      const CH = {
        Dm: { bass: 'D2', arp: ['D3', 'A3', 'D4', 'F4', 'A4'], stab: ['D4', 'F4', 'A4'], pad: ['D3', 'A3', 'D4', 'F4'] },
        Eb: { bass: 'Eb2', arp: ['Eb3', 'Bb3', 'Eb4', 'G4', 'Bb4'], stab: ['Eb4', 'G4', 'Bb4'], pad: ['Eb3', 'Bb3', 'Eb4', 'G4'] },
        Cm: { bass: 'C2', arp: ['C3', 'G3', 'C4', 'Eb4', 'G4'], stab: ['C4', 'Eb4', 'G4'], pad: ['C3', 'G3', 'C4', 'Eb4'] }
      };
      const CHART = ['Dm', 'Dm', 'Eb', 'Eb', 'Dm', 'Dm', 'Cm', 'Eb|Dm'];
      const chordAt = (bar, s) => {
        const c = CHART[bar % 8];
        if (c === 'Eb|Dm') return s < 8 ? CH.Eb : CH.Dm;
        return CH[c];
      };

      const ARP = { 0: 2, 2: 1, 3: 3, 6: 2, 8: 2, 10: 1, 11: 3, 14: 4 };
      const BASS = [[0, 5.5, 1], [6, 1.6, 1], [8, 2.6, 1.5], [11, 1.2, 1], [12, 1.8, 1], [14, 1.6, 2]];
      const STABS = { 2: 1, 6: 1, 10: 1, 14: 1 };

      // [16th step within the 8-bar loop, note, length in steps, scoop]
      const LEAD = [
        // bar 1
        [0, 'D5', 2, 1], [2, 'C5', 1], [3, 'Bb4', 1], [4, 'A4', 3, 1],
        [8, 'A4', 1], [9, 'Bb4', 1], [10, 'A4', 2], [12, 'G4', 1], [13, 'A4', 1], [14, 'F4', 2],
        // bar 2
        [16, 'A4', 2], [18, 'G4', 1], [19, 'F4', 1], [20, 'Eb4', 2], [22, 'D4', 3, 1],
        [28, 'F4', 1], [29, 'G4', 1], [30, 'A4', 1], [31, 'Bb4', 1],
        // bar 3
        [32, 'Bb4', 2, 1], [34, 'A4', 1], [35, 'G4', 1], [36, 'F4', 3],
        [40, 'Eb4', 1], [41, 'F4', 1], [42, 'G4', 2], [44, 'Bb4', 1], [45, 'A4', 1], [46, 'G4', 2],
        // bar 4
        [48, 'F4', 2], [50, 'Eb4', 1], [51, 'F4', 1], [52, 'G4', 4, 1],
        [60, 'A4', 1], [61, 'Bb4', 1], [62, 'C5', 1], [63, 'D5', 1],
        // bar 5
        [64, 'D5', 2, 1], [66, 'C5', 1], [67, 'Bb4', 1], [68, 'A4', 3],
        [72, 'A4', 1], [73, 'Bb4', 1], [74, 'A4', 2], [76, 'G4', 1], [77, 'A4', 1], [78, 'F4', 2],
        // bar 6
        [80, 'F4', 2], [82, 'G4', 1], [83, 'A4', 1], [84, 'Bb4', 2], [86, 'A4', 2],
        [88, 'G4', 2], [90, 'F4', 1], [91, 'Eb4', 1], [92, 'D4', 3, 1],
        // bar 7
        [96, 'C5', 2, 1], [98, 'Bb4', 1], [99, 'G4', 1], [100, 'Eb4', 2], [102, 'G4', 2],
        [104, 'C5', 1], [105, 'Bb4', 1], [106, 'A4', 1], [107, 'G4', 1], [108, 'F4', 1], [109, 'Eb4', 1], [110, 'D4', 2],
        // bar 8
        [112, 'Eb4', 2], [114, 'F4', 2], [116, 'G4', 2], [118, 'D4', 6, 1],
        [126, 'F4', 1], [127, 'G4', 1]
      ];
      const leadMap = {};
      LEAD.forEach((ev) => { leadMap[ev[0]] = ev; });

      const stopClock = startClock(96, (absStep, t, sd) => {
        const step = absStep % 128;
        const bar = Math.floor(step / 16);
        const s = step % 16;
        const chord = chordAt(bar, s);
        const fill = bar === 3 || bar === 7;
        const jt = t + (Math.random() - 0.5) * 0.008;

        // darbuka maqsum
        if (s === 0) doum(bus, jt, 0.58);
        else if (s === 2) tek(bus, jt, 0.24);
        else if (s === 4) { tek(bus, jt, 0.26); riq(bus, jt, 0.05); }
        else if (s === 6) doum(bus, jt, 0.28);
        else if (s === 7) tek(bus, jt, 0.09, 1.3);
        else if (s === 8) doum(bus, jt, 0.54);
        else if (s === 10) tek(bus, jt, 0.24);
        else if (s === 11) tek(bus, jt, 0.09, 1.35);
        else if (s === 12) { tek(bus, jt, 0.28); riq(bus, jt, 0.05); }
        else if (s === 13 && fill) tek(bus, jt, 0.18, 1.15);
        else if (s === 14) { if (fill) doum(bus, jt, 0.38); else tek(bus, jt, 0.26); }
        else if (s === 15) { if (fill) tek(bus, jt, 0.22, 0.9); else tek(bus, jt, 0.09, 1.35); }

        // bass
        for (let i = 0; i < BASS.length; i += 1) {
          const b = BASS[i];
          if (s === b[0]) bass(bus, t, hz(chord.bass) * b[2], b[1] * sd, 0.2);
        }

        // mandole arpeggio
        if (ARP[s] !== undefined) {
          const accent = (s === 0 || s === 8) ? 1.15 : 1;
          pluck(bus, jt, hz(chord.arp[ARP[s]]), 0.03 * accent, sd * 1.7, 2100);
        }

        // accordion off-beat stabs
        if (STABS[s]) accordion(bus, t, chord.stab.map(hz), sd * 1.1, 0.016);

        // soft pad on chord changes (bar 8 changes chord halfway)
        if (s === 0) pad(bus, t, chord.pad.map(hz), (bar === 7 ? 8 : 16) * sd * 0.98, 0.02);
        else if (s === 8 && bar === 7) pad(bus, t, chord.pad.map(hz), 8 * sd * 0.98, 0.02);

        // gasba-style lead
        const ev = leadMap[step];
        if (ev) lead(leadIn, t, hz(ev[1]), ev[2] * sd * 0.93, 0.058, !!ev[3]);
      });

      return { halt: stopClock, finish: null };
    }

    /* --- Track B: Chocolat bounce (F major, 106 bpm, 8-bar loop) ----------- */
    function playChocolat(bus) {
      const CH = {
        F: { bass: 'F2', arp: ['F4', 'A4', 'C5'] },
        Bb: { bass: 'Bb2', arp: ['F4', 'Bb4', 'D5'] },
        Dm: { bass: 'D2', arp: ['D4', 'F4', 'A4'] },
        Gm: { bass: 'G2', arp: ['G4', 'Bb4', 'D5'] },
        C: { bass: 'C3', arp: ['E4', 'G4', 'C5'] }
      };
      const CHART = ['F', 'F', 'Bb', 'Bb', 'F', 'Dm', 'Gm|C', 'F'];
      const chordAt = (bar, s) => {
        const c = CHART[bar % 8];
        if (c === 'Gm|C') return s < 8 ? CH.Gm : CH.C;
        return CH[c];
      };
      const OST = { 0: 0, 3: 1, 6: 2, 8: 2, 11: 1, 14: 0 };
      const WB_LOW = 560;
      const WB_HIGH = 840;

      // [16th step within the 8-bar loop, note, length in steps]
      const LEAD = [
        // bar 1
        [0, 'F5', 1], [1, 'F5', 1], [2, 'C5', 2], [4, 'A4', 1], [5, 'C5', 1], [6, 'F5', 2],
        [8, 'E5', 1], [9, 'F5', 1], [10, 'C5', 2], [12, 'A4', 2],
        // bar 2
        [16, 'F5', 1], [17, 'F5', 1], [18, 'C5', 2], [20, 'A4', 1], [21, 'C5', 1], [22, 'G5', 2],
        [24, 'F5', 3], [28, 'C5', 1], [29, 'D5', 1], [30, 'E5', 2],
        // bar 3
        [32, 'D5', 1], [33, 'D5', 1], [34, 'Bb4', 2], [36, 'F4', 1], [37, 'Bb4', 1], [38, 'D5', 2],
        [40, 'C5', 1], [41, 'D5', 1], [42, 'F5', 2], [44, 'D5', 2], [46, 'Bb4', 2],
        // bar 4
        [48, 'D5', 1], [49, 'D5', 1], [50, 'Bb4', 2], [52, 'F4', 1], [53, 'Bb4', 1], [54, 'C5', 2],
        [56, 'D5', 2], [60, 'C5', 1], [61, 'D5', 1], [62, 'E5', 2],
        // bar 5
        [64, 'F5', 2], [66, 'A5', 1], [67, 'F5', 1], [68, 'C5', 2], [70, 'A4', 2],
        [72, 'F5', 1], [73, 'E5', 1], [74, 'D5', 1], [75, 'C5', 1], [76, 'A4', 2], [78, 'C5', 2],
        // bar 6
        [80, 'D5', 2], [82, 'F5', 1], [83, 'D5', 1], [84, 'A4', 2], [86, 'D5', 2],
        [88, 'F5', 1], [89, 'E5', 1], [90, 'D5', 2], [92, 'A4', 2],
        // bar 7
        [96, 'G4', 1], [97, 'Bb4', 1], [98, 'D5', 2], [100, 'G5', 2], [102, 'F5', 2],
        [104, 'E5', 1], [105, 'G5', 1], [106, 'E5', 2], [108, 'D5', 1], [109, 'C5', 1], [110, 'G4', 2],
        // bar 8
        [112, 'F4', 1], [113, 'A4', 1], [114, 'C5', 1], [115, 'F5', 1], [116, 'F5', 2],
        [120, 'C5', 1], [121, 'F5', 1], [122, 'A5', 2], [124, 'F5', 4]
      ];
      const leadMap = {};
      LEAD.forEach((ev) => { leadMap[ev[0]] = ev; });

      const stopClock = startClock(106, (absStep, t, sd) => {
        const step = absStep % 128;
        const bar = Math.floor(step / 16);
        const s = step % 16;
        const chord = chordAt(bar, s);
        const jt = t + (Math.random() - 0.5) * 0.006;

        // shaker — sixteenth-note island shimmer
        const shVol = s % 4 === 0 ? 0.03 : s % 2 === 0 ? 0.023 : 0.014;
        shaker(bus, jt, shVol, 0.034);

        // woodblock — the 3-3-2 "cho-cho" clave
        if (s === 0 || s === 6 || s === 11) woodblock(bus, jt, WB_LOW, 0.085);
        if (s === 3 || s === 8 || s === 14) woodblock(bus, jt, WB_HIGH, 0.07);
        if ((bar === 0 || bar === 4) && (s === 1 || s === 2)) woodblock(bus, jt, s === 1 ? WB_HIGH : WB_LOW, 0.048);

        // soft kick
        if (s === 0) thump(bus, t, 0.36);
        else if (s === 8) thump(bus, t, 0.32);
        else if (s === 14) thump(bus, t, 0.16);

        // handclaps on two and four
        if (s === 4 || s === 12) clap(bus, jt, 0.105);

        // bouncy tresillo bass
        const root = hz(chord.bass);
        if (s === 0 || s === 8) bass(bus, t, root, 2.3 * sd, 0.2);
        else if (s === 3 || s === 11) bass(bus, t, root, 1.9 * sd, 0.18);
        else if (s === 6) bass(bus, t, root * 1.5, 1.6 * sd, 0.16);
        else if (s === 14) bass(bus, t, root * 1.5, 1.5 * sd, 0.15);

        // marimba ostinato
        if (OST[s] !== undefined) {
          marimba(bus, jt, hz(chord.arp[OST[s]]), (s === 0 || s === 8) ? 0.055 : 0.046, 0.24);
        }

        // marimba + reed lead
        const ev = leadMap[step];
        if (ev) {
          const f = hz(ev[1]);
          const dur = ev[2] * sd;
          marimba(bus, t, f, 0.082, Math.min(0.5, dur * 1.5 + 0.08));
          reed(bus, t, f, dur * 0.86, 0.026);
        }
      });

      return { halt: stopClock, finish: null };
    }

    /* --- Bonus track: Quiet Hours (the original ambient pad) --------------- */
    function playHours(bus) {
      const padGain = ctx.createGain();
      padGain.gain.value = 0.26;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 820;
      filter.Q.value = 0.4;
      padGain.connect(filter);
      filter.connect(bus);

      const voices = [
        { f: 146.83, g: 0.6, type: 'sine', detune: -3 },   // D3
        { f: 220.0, g: 0.42, type: 'sine', detune: 3 },    // A3
        { f: 293.66, g: 0.3, type: 'sine', detune: -4 },   // D4
        { f: 369.99, g: 0.16, type: 'sine', detune: 4 },   // F#4
        { f: 440.0, g: 0.1, type: 'triangle', detune: -5 } // A4
      ];
      const nodes = [];
      const t0 = ctx.currentTime + 0.05;

      voices.forEach((v, i) => {
        const osc = ctx.createOscillator();
        osc.type = v.type;
        osc.frequency.value = v.f;
        osc.detune.value = v.detune;
        const gain = ctx.createGain();
        gain.gain.value = v.g * 0.5;
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.045 + i * 0.013;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = v.g * 0.28;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        osc.connect(gain);
        gain.connect(padGain);
        osc.start(t0);
        lfo.start(t0);
        nodes.push(osc, lfo);
      });

      // Very slow filter movement, like a room breathing.
      const filterLfo = ctx.createOscillator();
      filterLfo.frequency.value = 0.03;
      const filterLfoGain = ctx.createGain();
      filterLfoGain.gain.value = 170;
      filterLfo.connect(filterLfoGain);
      filterLfoGain.connect(filter.frequency);
      filterLfo.start(t0);
      nodes.push(filterLfo);

      return {
        halt: null,
        finish: () => {
          nodes.forEach((n) => { try { n.stop(); } catch (e) { /* noop */ } });
        }
      };
    }

    const TRACK_DEFS = {
      rai: { fadeIn: 0.5, play: playRai },
      chocolat: { fadeIn: 0.5, play: playChocolat },
      hours: { fadeIn: 2.2, play: playHours }
    };

    /* --- transport --------------------------------------------------------- */
    function startSelected() {
      if (!on || current) return;
      const c = getCtx();
      if (!c) return;
      const def = TRACK_DEFS[selected];
      if (!def) return;
      const now = c.currentTime;
      const bus = c.createGain();
      bus.gain.setValueAtTime(0.0001, now);
      bus.gain.exponentialRampToValueAtTime(0.85, now + def.fadeIn);
      bus.connect(master);
      master.gain.setTargetAtTime(volume, now, 0.03);
      const parts = def.play(bus) || {};
      current = { name: selected, bus, halt: parts.halt, finish: parts.finish };
    }

    function stopCurrent(fade) {
      if (!current || !ctx) return;
      const cur = current;
      current = null;
      const now = ctx.currentTime;
      try { if (cur.halt) cur.halt(); } catch (e) { /* noop */ }
      try {
        cur.bus.gain.cancelScheduledValues(now);
        cur.bus.gain.setValueAtTime(Math.max(cur.bus.gain.value, 0.0001), now);
        cur.bus.gain.exponentialRampToValueAtTime(0.0001, now + fade);
      } catch (e) { /* noop */ }
      window.setTimeout(() => {
        try { if (cur.finish) cur.finish(); } catch (e) { /* noop */ }
        try { cur.bus.disconnect(); } catch (e) { /* noop */ }
      }, fade * 1000 + 150);
    }

    function toggle() {
      if (!on) {
        if (!getCtx()) return false;
        on = true;
        window.clearTimeout(suspendTimer);
        startSelected();
      } else {
        on = false;
        stopCurrent(0.3);
        window.clearTimeout(suspendTimer);
        suspendTimer = window.setTimeout(() => {
          if (!on && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
        }, 1100);
      }
      emit();
      return on;
    }

    function setTrack(name) {
      if (!TRACK_DEFS[name] || name === selected) return selected;
      selected = name;
      if (on) {
        stopCurrent(0.26);
        startSelected();
      }
      emit();
      return selected;
    }

    function setVolume(v) {
      const n = Number(v);
      volume = Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : volume;
      if (master && ctx) master.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
      return volume;
    }

    function tone(freq, when, dur, vol) {
      if (!ctx || !chimeOut) return;
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(vol, when + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      o.connect(g);
      g.connect(chimeOut);
      o.start(when);
      o.stop(when + dur + 0.05);
    }

    function chime(kind, n = 0) {
      if (!on || !ctx || !chimeOut) return;
      const set = CHIME_SETS[selected] || CHIME_SETS.hours;
      const t = ctx.currentTime + 0.02;
      const V = 0.07;
      if (kind === 'open') {
        set.open.forEach((f, i) => tone(f, t + i * 0.11, 2.8, V));
      } else if (kind === 'page') {
        tone(set.page[0], t, 2.4, V);
        tone(set.page[1], t + 0.07, 2.1, V * 0.5);
      } else if (kind === 'turn') {
        set.turn.forEach((f, i) => tone(f, t + i * 0.08, 2.0, V * 0.85));
      } else if (kind === 'star') {
        const f = set.star[((n % set.star.length) + set.star.length) % set.star.length];
        tone(f, t, 3.2, V);
        tone(f / 2, t, 2.6, V * 0.5);
        tone(f * 1.5, t + 0.1, 2.0, V * 0.3);
      } else if (kind === 'boat') {
        tone(set.boat[0], t, 2.4, V * 0.75);
        tone(set.boat[1], t + 0.16, 2.2, V * 0.6);
      }
    }

    // Pause cleanly in background tabs; resume with her when she comes back.
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      if (document.hidden) {
        if (ctx.state === 'running') ctx.suspend().catch(() => {});
      } else if (on && ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
    });

    return {
      toggle,
      chime,
      setTrack,
      setVolume,
      onChange(fn) {
        listeners.add(fn);
        return () => listeners.delete(fn);
      },
      get on() { return on; },
      get track() { return selected; },
      get playing() { return !!(on && current); },
      get volume() { return volume; },
      tracks: TRACK_DEFS
    };
  })();

  /* ------------------------------------------------------------------------
     Music controls — header button + the mixtape player
     ------------------------------------------------------------------------ */
  const soundBtn = $('#soundBtn');
  const trackToggle = $('#trackToggle');
  const trackTitle = $('#trackTitle');
  const trackSide = $('#trackSide');
  const trackDesc = $('#trackDesc');
  const nowLabel = $('#nowLabel');
  const cassette = $('#cassette');
  const mixtape = $('#mixtape');
  const volumeRange = $('#volumeRange');
  const trackPicks = $$('.track-pick');

  const TRACK_META = {
    rai: {
      title: 'Raï for Houba',
      short: 'Raï on',
      side: 'Side A',
      now: 'Now playing · Side A',
      desc: 'An original darbuka, mandole and gasba-style groove — written in the spirit of Cheba Warda, note for note our own.'
    },
    chocolat: {
      title: 'Chocolat bounce',
      short: 'Chocolat on',
      side: 'Side B',
      now: 'Now playing · Side B',
      desc: 'A sunny little calypso riff with marimba, woodblock and a cheeky “cho-cho” — for the chocolat song she once listened to.'
    },
    hours: {
      title: 'Quiet Hours',
      short: 'Quiet on',
      side: 'Bonus',
      now: 'Now playing · Bonus track',
      desc: 'The slow ambient pad from the breathing chapter — best paired with the tide in Chapter III.'
    }
  };

  function syncSoundUI() {
    const on = Sound.on;
    const meta = TRACK_META[Sound.track] || TRACK_META.rai;

    if (soundBtn) {
      soundBtn.setAttribute('aria-pressed', String(on));
      soundBtn.setAttribute('aria-label', on ? `Turn sound off — ${meta.title} is playing` : 'Turn sound on');
      const label = $('.sound-btn__text', soundBtn);
      if (label) label.textContent = on ? meta.short : 'Sound off';
    }

    if (trackToggle) {
      trackToggle.setAttribute('aria-pressed', String(on));
      trackToggle.setAttribute('aria-label', on ? `Pause — ${meta.title}` : `Play — ${meta.title}`);
      const label = $('.track-toggle__label', trackToggle);
      if (label) label.textContent = on ? 'Pause' : 'Play';
      trackToggle.classList.toggle('is-playing', on);
    }

    if (cassette) cassette.classList.toggle('is-playing', on);
    if (mixtape) mixtape.classList.toggle('is-playing', on);

    trackPicks.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.track === Sound.track));
    });

    if (trackTitle) trackTitle.textContent = meta.title;
    if (trackDesc) trackDesc.textContent = meta.desc;
    if (trackSide) trackSide.textContent = meta.side;
    if (nowLabel) nowLabel.textContent = on ? meta.now : `${meta.side} · ready when you are`;
  }

  if (soundBtn) {
    soundBtn.addEventListener('click', () => { Sound.toggle(); });
  }

  if (trackToggle) {
    trackToggle.addEventListener('click', () => { Sound.toggle(); });
  }

  trackPicks.forEach((btn) => {
    btn.addEventListener('click', () => {
      Sound.setTrack(btn.dataset.track);
      if (!Sound.on) Sound.toggle();
    });
  });

  if (volumeRange) {
    volumeRange.value = String(Math.round(Sound.volume * 100));
    volumeRange.addEventListener('input', () => {
      Sound.setVolume(Number(volumeRange.value) / 100);
    });
  }

  Sound.onChange(syncSoundUI);
  syncSoundUI();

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
