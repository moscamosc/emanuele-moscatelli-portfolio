// Motore audio condiviso: contesto, segnaposto generativi, suoni d'interfaccia.
let ctx = null;
let noiseBuf = null;
let uiBus = null;

export function getCtx() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function hash(str) {
  let h = 2166136261;
  for (const c of str) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mtof = m => 440 * 2 ** ((m - 69) / 12);

function noise() {
  const ac = getCtx();
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function env(g, t, a, peak, d) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function noiseHit(dest, t, { type = 'bandpass', freq = 2000, q = 1, peak = 0.3, a = 0.002, d = 0.05 } = {}) {
  const ac = getCtx();
  const s = ac.createBufferSource(); s.buffer = noise();
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ac.createGain(); env(g, t, a, peak, d);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 1.2); s.stop(t + a + d + 0.05);
}

function toneHit(dest, t, { f0 = 120, f1 = 45, type = 'sine', peak = 0.6, a = 0.003, d = 0.3 } = {}) {
  const ac = getCtx();
  const o = ac.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  const g = ac.createGain(); env(g, t, a, peak, d);
  o.connect(g).connect(dest); o.start(t); o.stop(t + a + d + 0.05);
}

function sweep(dest, t, dur, { from = 200, to = 5000, peak = 0.2, q = 4 } = {}) {
  const ac = getCtx();
  const s = ac.createBufferSource(); s.buffer = noise(); s.loop = true;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = q;
  f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + dur * 0.95);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.04);
  s.connect(f).connect(g).connect(dest); s.start(t); s.stop(t + dur + 0.1);
}

// ── Segnaposto generativo ──────────────────────────────────────
// Ogni lavoro ha un suono suo (stesso id → stesso suono).
// Podcast: un letto musicale e una "voce" sintetica che borbotta.
// Video: pad, ritmica, riser e impatti da trailer.
const VOWELS = [[730, 1090], [270, 2290], [530, 1840], [300, 870], [660, 1720], [400, 1900], [570, 840]];

export function createSynth(work) {
  const ac = getCtx();
  const r = rng(hash(work.id));
  const pick = a => a[Math.floor(r() * a.length)];
  const isVideo = work.kind === 'video';

  const out = ac.createGain(); out.gain.value = 0.0001;
  const bus = ac.createGain(); bus.gain.value = 0.9;
  const comp = ac.createDynamicsCompressor(); comp.threshold.value = -20; comp.ratio.value = 4;
  bus.connect(comp); comp.connect(out);

  const oscs = [];
  const osc = (type, freq) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = freq; oscs.push(o); return o; };

  const scale = pick([[0, 3, 7, 10], [0, 2, 7, 9], [0, 4, 7, 11], [0, 5, 7, 10]]);
  const root = 38 + Math.floor(r() * 8);
  const chords = [0, pick([5, 7, -2, 3]), pick([-4, 2, 7]), pick([0, 5])];

  // pad
  const padF = ac.createBiquadFilter(); padF.type = 'lowpass'; padF.frequency.value = 500 + r() * 600; padF.Q.value = 1;
  const padG = ac.createGain(); padG.gain.value = isVideo ? 0.06 : 0.03;
  padG.connect(padF); padF.connect(bus);
  const pads = [];
  [scale[0] + 12, scale[1] + 12, scale[2] + 24].forEach(iv => {
    [-7, 7].forEach(det => { const o = osc('sawtooth', mtof(root + iv)); o.detune.value = det; o.connect(padG); pads.push({ o, iv }); });
  });
  const lfo = osc('sine', 0.05 + r() * 0.08);
  const lfoG = ac.createGain(); lfoG.gain.value = 300; lfo.connect(lfoG); lfoG.connect(padF.frequency);
  const sub = osc('sine', mtof(root));
  const subG = ac.createGain(); subG.gain.value = isVideo ? 0.12 : 0.05; sub.connect(subG); subG.connect(bus);

  // voce sintetica
  let voice = null;
  if (!isVideo) {
    const v = osc('sawtooth', 95 + r() * 85);
    const vEnv = ac.createGain(); vEnv.gain.value = 0;
    const f1 = ac.createBiquadFilter(); f1.type = 'bandpass'; f1.Q.value = 6;
    const f2 = ac.createBiquadFilter(); f2.type = 'bandpass'; f2.Q.value = 9;
    const vOut = ac.createGain(); vOut.gain.value = 1.6;
    v.connect(vEnv); vEnv.connect(f1); vEnv.connect(f2); f1.connect(vOut); f2.connect(vOut); vOut.connect(bus);
    voice = { v, vEnv, f1, f2, base: v.frequency.value };
  }

  const setChord = (c, t) => {
    pads.forEach(({ o, iv }) => o.frequency.setTargetAtTime(mtof(root + iv + c), t, 0.5));
    sub.frequency.setTargetAtTime(mtof(root + c), t, 0.4);
  };

  const tempo = 72 + Math.floor(r() * 40);
  const step16 = 60 / tempo / 4;
  const kickPat = pick([[0, 8], [0, 6, 8], [0, 10], [0, 3, 8, 11]]);
  let step = 0, next = 0, timer = null, running = false, started = false;
  let syl = 0, lastChord = 0, chordIdx = 0, playedBefore = 0, playStart = 0;
  const duration = 64;

  function stepVoice(t) {
    if (t - lastChord > 8) { lastChord = t; chordIdx++; setChord(chords[chordIdx % chords.length], t); }
    if (syl <= 0) { syl = 3 + Math.floor(Math.random() * 9); next = t + 0.3 + Math.random() * 0.9; return; }
    syl--;
    const dur = 0.08 + Math.random() * 0.16;
    const [a, b] = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    voice.f1.frequency.setTargetAtTime(a, t, 0.015);
    voice.f2.frequency.setTargetAtTime(b, t, 0.015);
    voice.v.frequency.setTargetAtTime(voice.base * (0.88 + Math.random() * 0.3), t, 0.03);
    voice.vEnv.gain.setTargetAtTime(0.55, t, 0.012);
    voice.vEnv.gain.setTargetAtTime(0, t + dur * 0.75, 0.025);
    if (Math.random() < 0.35) noiseHit(bus, t, { type: 'highpass', freq: 3500, peak: 0.04, d: 0.04 });
    next = t + dur + 0.02;
  }

  function stepVideo(t) {
    const s = step % 16, bar = Math.floor(step / 16);
    if (kickPat.includes(s)) toneHit(bus, t, { f0: 110, f1: 42, peak: 0.55, d: 0.32 });
    if (s % 4 === 2) noiseHit(bus, t, { type: 'highpass', freq: 7000, peak: 0.06, d: 0.04 });
    if (s === 4 || s === 12) noiseHit(bus, t, { freq: 1800, q: 0.8, peak: 0.12, d: 0.12 });
    if (s === 0 && bar % 4 === 0) setChord(chords[(bar / 4) % chords.length], t);
    if (s === 0 && bar % 8 === 7) sweep(bus, t, step16 * 16, { peak: 0.18 });
    if (s === 0 && bar % 8 === 0 && bar > 0) {
      toneHit(bus, t, { f0: 80, f1: 28, peak: 0.7, d: 1.2 });
      noiseHit(bus, t, { type: 'lowpass', freq: 900, peak: 0.3, a: 0.003, d: 0.9 });
    }
    step++;
    next = t + step16;
  }

  function schedule() {
    const now = ac.currentTime;
    if (next < now) next = now + 0.03;
    while (next < now + 0.2) (isVideo ? stepVideo : stepVoice)(next);
  }

  return {
    output: out,
    duration,
    placeholder: true,
    get running() { return running; },
    get position() { return (playedBefore + (running ? ac.currentTime - playStart : 0)) % duration; },
    start() {
      if (running) return;
      if (!started) { oscs.forEach(o => o.start()); started = true; }
      running = true;
      playStart = ac.currentTime;
      out.gain.cancelScheduledValues(ac.currentTime);
      out.gain.setTargetAtTime(1, ac.currentTime, 0.08);
      next = 0; schedule();
      timer = setInterval(schedule, 50);
    },
    pause() {
      if (!running) return;
      running = false;
      clearInterval(timer);
      playedBefore += ac.currentTime - playStart;
      out.gain.cancelScheduledValues(ac.currentTime);
      out.gain.setTargetAtTime(0.0001, ac.currentTime, 0.06);
      if (voice) { voice.vEnv.gain.cancelScheduledValues(ac.currentTime); voice.vEnv.gain.setTargetAtTime(0, ac.currentTime, 0.02); }
    },
    stop() {
      this.pause();
      setTimeout(() => { oscs.forEach(o => { try { o.stop(); } catch {} }); out.disconnect(); }, 500);
    },
  };
}

// ── Suoni d'interfaccia ────────────────────────────────────────
function ui() {
  const ac = getCtx();
  if (!uiBus) { uiBus = ac.createGain(); uiBus.gain.value = 0.5; uiBus.connect(ac.destination); }
  return uiBus;
}

export function uiSound(name) {
  const ac = getCtx(), t = ac.currentTime + 0.01, out = ui();
  switch (name) {
    case 'click':
      noiseHit(out, t, { type: 'highpass', freq: 3000, peak: 0.2, d: 0.02 });
      break;
    case 'needle':
      toneHit(out, t, { f0: 90, f1: 40, peak: 0.45, d: 0.18 });
      for (let i = 0; i < 14; i++) noiseHit(out, t + 0.05 + Math.random() * 0.5, { type: 'highpass', freq: 2500 + Math.random() * 3000, peak: 0.05 + Math.random() * 0.12, d: 0.006 });
      break;
    case 'lift':
      noiseHit(out, t, { freq: 900, q: 2, peak: 0.15, d: 0.08 });
      break;
    case 'tray': {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 48;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 380;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.05);
      g.gain.setValueAtTime(0.12, t + 0.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
      o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + 0.65);
      noiseHit(out, t + 0.6, { freq: 1800, q: 3, peak: 0.3, d: 0.03 });
      break;
    }
    case 'roll':
      for (let i = 0; i < 9; i++) noiseHit(out, t + i * 0.13 + Math.random() * 0.07, { freq: 1300 + Math.random() * 1800, q: 4, peak: 0.4 * (1 - i / 11), d: 0.03 });
      break;
    case 'land':
      toneHit(out, t, { f0: 160, f1: 60, peak: 0.5, d: 0.12 });
      noiseHit(out, t, { freq: 1600, q: 3, peak: 0.4, d: 0.04 });
      break;
    case 'whoosh':
      sweep(out, t, 0.35, { from: 400, to: 3000, peak: 0.12, q: 2 });
      break;
    case 'error':
      toneHit(out, t, { f0: 220, f1: 200, type: 'square', peak: 0.06, d: 0.08 });
      toneHit(out, t + 0.12, { f0: 165, f1: 150, type: 'square', peak: 0.06, d: 0.12 });
      break;
    case 'enter':
      sweep(out, t, 0.9, { from: 150, to: 2500, peak: 0.1, q: 3 });
      toneHit(out, t + 0.9, { f0: 70, f1: 40, peak: 0.5, d: 1.0 });
      break;
  }
}

// Fruscio da vinile in loop.
export function createCrackle() {
  const ac = getCtx();
  const len = ac.sampleRate * 4;
  const b = ac.createBuffer(1, len, ac.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) {
    d[i] += (Math.random() * 2 - 1) * 0.01;
    if (Math.random() < 0.0004) {
      const amp = (Math.random() * 0.6 + 0.2) * (Math.random() < 0.5 ? -1 : 1);
      for (let k = 0; k < 30 && i + k < len; k++) d[i + k] += amp * Math.exp(-k / 4);
    }
  }
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 6000;
  const g = ac.createGain(); g.gain.value = 0.0001;
  let src = null;
  f.connect(g);
  return {
    output: g,
    start() {
      if (!src) { src = ac.createBufferSource(); src.buffer = b; src.loop = true; src.connect(f); src.start(); }
      g.gain.setTargetAtTime(0.45, ac.currentTime, 0.1);
    },
    pause() { g.gain.setTargetAtTime(0.0001, ac.currentTime, 0.05); },
  };
}
