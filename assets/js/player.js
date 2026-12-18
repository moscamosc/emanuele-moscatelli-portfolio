// Sorgenti (file, YouTube/Vimeo, segnaposto), copertine tipografiche e player.
import { getCtx, createSynth } from './audio.js';
import { code } from './data.js';
import { t, L } from './i18n.js';

// ── Colori per lavoro ─────────────────────────────────────────
const PAL = {
  podcast: [
    { bg: '#FF4D1F', fg: '#151412' },
    { bg: '#151412', fg: '#FF4D1F' },
    { bg: '#F0A41C', fg: '#151412' },
    { bg: '#E1D9CB', fg: '#151412', ac: '#FF4D1F' },
  ],
  video: [
    { bg: '#2C46E8', fg: '#EEE9DF' },
    { bg: '#10183F', fg: '#A9B8FF' },
    { bg: '#A9B8FF', fg: '#10183F' },
    { bg: '#151412', fg: '#EEE9DF', ac: '#2C46E8' },
  ],
};

export function workColors(w) {
  const p = PAL[w.kind][(w.n - 1) % 4];
  return { ...p, ac: p.ac || p.fg };
}

export const pad2 = n => String(Math.floor(n)).padStart(2, '0');
export const roleLabel = w => t('role.' + w.role);
export const formatLabel = w => t('format.' + w.format);
export const kindLabel = w => t('kind.' + w.kind);
export const fmtTime = s => (isFinite(s) && s > 0 ? `${pad2(s / 60)}:${pad2(s % 60)}` : '00:00');
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export const ICON = {
  play: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
  pause: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 4h4.5v16H6zM13.5 4H18v16h-4.5z" fill="currentColor"/></svg>',
  eject: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 4l8 10H4zM4 17h16v3H4z" fill="currentColor"/></svg>',
};

// ── Copertina HTML ────────────────────────────────────────────
export function coverEl(w) {
  const c = workColors(w);
  const el = document.createElement('span');
  el.className = `cover cover--${w.kind}`;
  el.style.setProperty('--c-bg', c.bg);
  el.style.setProperty('--c-fg', c.fg);
  el.style.setProperty('--c-ac', c.ac);
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<span class="cover-code">${code(w)}</span><span class="cover-kind">${esc(formatLabel(w))}</span><span class="cover-num">${pad2(w.n)}</span><span class="cover-title">${esc(L(w.title))}</span>`;
  return el;
}

// ── Disegno su canvas (3D, schermi, visualizzatori) ───────────
const FAM = { sans: "Archivo, 'Arial Narrow', sans-serif", mono: "'IBM Plex Mono', ui-monospace, monospace" };

export function setFont(ctx, weight, size, stretch = 'normal', fam = 'sans') {
  ctx.font = `${weight} ${Math.round(size)}px ${FAM[fam]}`;
  if ('fontStretch' in ctx) ctx.fontStretch = stretch;
}

export function fitFont(ctx, text, maxW, weight, size, stretch, fam) {
  let s = size;
  setFont(ctx, weight, s, stretch, fam);
  while (s > 6 && ctx.measureText(text).width > maxW) { s *= 0.95; setFont(ctx, weight, s, stretch, fam); }
  return s;
}

export function wrapText(ctx, text, maxW, maxLines = 3) {
  const lines = [];
  let line = '';
  for (const wd of String(text).split(/\s+/)) {
    const test = line ? `${line} ${wd}` : wd;
    if (ctx.measureText(test).width > maxW && line) { lines.push(line); line = wd; } else line = test;
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] += '…'; }
  return lines;
}

export function drawCover(ctx, w, h, work, { meta = false } = {}) {
  const c = workColors(work), u = w / 100;
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.16; ctx.strokeStyle = c.fg; ctx.fillStyle = c.fg; ctx.lineWidth = Math.max(1, u * 0.45);
  if (work.kind === 'podcast') {
    for (let r = u * 5; r < w * 1.3; r += u * 3.2) { ctx.beginPath(); ctx.arc(w * 0.74, w * 0.3, r, 0, Math.PI * 2); ctx.stroke(); }
  } else {
    for (let x = u * 2; x < w; x += u * 8) { ctx.fillRect(x, u * 2, u * 4, u * 3); ctx.fillRect(x, h - u * 5, u * 4, u * 3); }
  }
  ctx.restore();

  ctx.fillStyle = c.fg; ctx.textBaseline = 'top';
  setFont(ctx, 500, u * 4.6, 'normal', 'mono');
  ctx.textAlign = 'left'; ctx.fillText(code(work), u * 6, u * 7);
  ctx.textAlign = 'right'; ctx.fillText(formatLabel(work).toUpperCase(), w - u * 6, u * 7);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

  setFont(ctx, 900, w * 0.8, 'extra-condensed');
  ctx.fillText(pad2(work.n), u * 3, u * 72);

  let y = h - u * 6;
  if (meta) {
    setFont(ctx, 500, u * 3.8, 'normal', 'mono');
    ctx.globalAlpha = 0.85;
    for (const l of [[L(work.client), work.year].filter(Boolean).join(' · '), roleLabel(work)]) { ctx.fillText(l.toUpperCase(), u * 6, y); y -= u * 5.2; }
    ctx.globalAlpha = 1;
    y -= u * 2.5;
  }
  setFont(ctx, 800, u * 7.2, 'condensed');
  const tl = wrapText(ctx, L(work.title).toUpperCase(), w - u * 12, 3);
  for (let i = tl.length - 1; i >= 0; i--) { ctx.fillText(tl[i], u * 6, y); y -= u * 7.4; }
}

const binIndex = (i, n, len) => Math.min(len - 1, Math.floor(2 + Math.pow(i / n, 1.8) * len * 0.45));

function timecode(s) {
  const f = Math.floor((s % 1) * 25);
  return `${pad2(s / 3600)}:${pad2((s / 60) % 60)}:${pad2(s % 60)}:${pad2(f)}`;
}

// Fotogramma del video segnaposto.
export function drawVideoFrame(ctx, w, h, time, work, freq) {
  const c = workColors(work), u = w / 100;
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.1; ctx.fillStyle = c.fg;
  const sp = u * 9, off = (time * u * 7) % sp;
  for (let x = -sp * 2 + off; x < w + sp * 2; x += sp) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + u * 3, 0); ctx.lineTo(x + u * 3 - h * 0.4, h); ctx.lineTo(x - h * 0.4, h); ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = c.fg; ctx.textBaseline = 'alphabetic';
  setFont(ctx, 900, h * 0.95, 'extra-condensed');
  ctx.fillText(pad2(work.n), u * 3 + Math.sin(time * 0.4) * u * 2, h * 0.88);

  setFont(ctx, 800, u * 4.2, 'condensed');
  ctx.textAlign = 'right';
  wrapText(ctx, L(work.title).toUpperCase(), w * 0.45, 3).forEach((l, i) => ctx.fillText(l, w - u * 4, h * 0.3 + i * u * 4.4));
  ctx.textAlign = 'left';

  if (freq) {
    const n = 48, bw = (w * 0.48) / n, base = h * 0.8;
    for (let i = 0; i < n; i++) {
      const v = freq[binIndex(i, n, freq.length)] / 255;
      const bh = Math.max(u * 0.3, v * h * 0.3);
      ctx.fillRect(w * 0.48 + i * bw, base - bh, bw * 0.55, bh);
    }
  }

  setFont(ctx, 500, Math.max(9, u * 2.4), 'normal', 'mono');
  ctx.textBaseline = 'top';
  if (Math.floor(time * 1.5) % 2 === 0) { ctx.fillStyle = '#FF4D1F'; ctx.beginPath(); ctx.arc(u * 4.5, u * 4.6, u * 1.1, 0, 7); ctx.fill(); }
  ctx.fillStyle = c.fg;
  ctx.fillText(`REC  ${code(work)}`, u * 6.5, u * 3.4);
  ctx.textAlign = 'right';
  ctx.fillText(t('ui.placeholder').toUpperCase(), w - u * 4, u * 3.4);
  ctx.textBaseline = 'bottom';
  ctx.fillText(timecode(time), w - u * 4, h - u * 3);
  ctx.textAlign = 'left';
}

// Visualizzatore per l'audio.
export function drawAudioViz(ctx, w, h, time, work, freq) {
  const c = workColors(work), u = w / 100;
  ctx.fillStyle = c.bg; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = c.fg;
  const n = 64, bw = w / n, mid = h * 0.56;
  for (let i = 0; i < n; i++) {
    const v = freq ? freq[binIndex(i, n, freq.length)] / 255 : 0;
    const idle = 0.015 + 0.012 * Math.sin(time * 2 + i * 0.4);
    const a = Math.max(v * v * 1.1, idle) * h * 0.4;
    ctx.fillRect(i * bw + bw * 0.22, mid - a, bw * 0.56, a * 2);
  }
  ctx.textBaseline = 'top';
  setFont(ctx, 500, Math.max(10, u * 2.2), 'normal', 'mono');
  ctx.fillText(`${code(work)} · ${kindLabel(work).toUpperCase()}`, u * 3, u * 3);
  ctx.textAlign = 'right';
  ctx.fillText(roleLabel(work).toUpperCase(), w - u * 3, u * 3);
  ctx.textAlign = 'left';
  setFont(ctx, 800, Math.max(14, u * 4.4), 'condensed');
  ctx.fillText(L(work.title).toUpperCase(), u * 3, u * 7);
}

// ── Sorgente unica per ogni tipo di media ─────────────────────
// Restituisce sempre: play, pause, stop, playing, position, duration, seek,
// analyser (se c'è audio analizzabile), el (video/iframe da mostrare).
// webaudio: false fa suonare il video direttamente (audio e immagine restano perfettamente allineati);
// el: un elemento <video> già precaricato da riutilizzare.
export function createSource(work, { destination, webaudio = true, el: preEl = null, volume = 1 } = {}) {
  const ac = getCtx();
  const m = work.media || {};
  if (m.youtube || m.vimeo) return embedSource(work);

  const analyser = ac.createAnalyser();
  analyser.fftSize = 1024; analyser.smoothingTimeConstant = 0.78;
  analyser.connect(destination || ac.destination);

  if (m.audio || m.video) {
    const el = preEl || document.createElement(m.video ? 'video' : 'audio');
    if (!preEl) { el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.playsInline = true; el.src = m.video || m.audio; }
    const direct = !webaudio && m.video;
    let node = null;
    if (direct) { el.volume = volume; analyser.disconnect(); }
    else { node = ac.createMediaElementSource(el); node.connect(analyser); }
    return {
      type: m.video ? 'video' : 'audio', el, analyser: direct ? null : analyser,
      play() { getCtx(); return el.play().catch(() => {}); },
      pause() { el.pause(); },
      stop() { el.pause(); el.removeAttribute('src'); el.load(); node?.disconnect(); analyser.disconnect(); },
      get playing() { return !el.paused && !el.ended; },
      get position() { return el.currentTime; },
      get duration() { return el.duration || 0; },
      seek(s) { el.currentTime = s; },
    };
  }

  const syn = createSynth(work);
  syn.output.connect(analyser);
  return {
    type: 'synth', placeholder: true, el: null, analyser,
    play() { syn.start(); },
    pause() { syn.pause(); },
    stop() { syn.stop(); setTimeout(() => analyser.disconnect(), 600); },
    get playing() { return syn.running; },
    get position() { return syn.position; },
    get duration() { return syn.duration; },
    seek() {},
  };
}

function embedSource(work) {
  const m = work.media;
  const el = document.createElement('iframe');
  el.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
  el.allowFullscreen = true;
  el.title = L(work.title);
  const src = m.youtube
    ? `https://www.youtube-nocookie.com/embed/${m.youtube}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`
    : `https://player.vimeo.com/video/${m.vimeo}?autoplay=1&title=0&byline=0&portrait=0`;
  let playing = false;
  const cmd = (yt, vm) => {
    try { el.contentWindow.postMessage(m.youtube ? JSON.stringify({ event: 'command', func: yt, args: [] }) : JSON.stringify({ method: vm }), '*'); } catch {}
  };
  return {
    type: 'embed', el, analyser: null,
    play() { if (!el.src || el.src === 'about:blank') el.src = src; else cmd('playVideo', 'play'); playing = true; },
    pause() { cmd('pauseVideo', 'pause'); playing = false; },
    stop() { el.src = 'about:blank'; playing = false; },
    get playing() { return playing; },
    position: 0, duration: 0, seek() {},
  };
}

// ── Player con interfaccia ────────────────────────────────────
export class WorkPlayer {
  static current = null;

  constructor(work, mount, { autoplay = true, bar = true, onState } = {}) {
    this.work = work;
    this.onState = onState;
    this.src = createSource(work, { webaudio: !work.media?.video }); // video: audio diretto, sempre allineato
    this.vt = 0;
    const isV = work.kind === 'video';
    const root = this.root = document.createElement('div');
    root.className = `wp wp--${isV ? 'video' : 'audio'}`;
    const screen = document.createElement('div');
    screen.className = 'wp-screen';
    if (this.src.el && this.src.type !== 'audio') screen.append(this.src.el);
    else {
      this.canvas = document.createElement('canvas');
      this.ctx2d = this.canvas.getContext('2d');
      screen.append(this.canvas);
      screen.addEventListener('click', () => this.toggle());
    }
    root.append(screen);

    if (bar && this.src.type !== 'embed') {
      const b = document.createElement('div');
      b.className = 'wp-bar';
      b.innerHTML = `
        <button type="button" class="wp-toggle"></button>
        <div class="wp-progress" role="presentation"><span></span></div>
        <span class="wp-time mono">00:00</span>
        ${this.src.placeholder ? `<span class="wp-badge mono" title="${esc(t('ui.placeholderNote'))}">${esc(t('ui.placeholder'))}</span>` : ''}`;
      root.append(b);
      this.btn = b.querySelector('.wp-toggle');
      this.fill = b.querySelector('.wp-progress span');
      this.time = b.querySelector('.wp-time');
      this.btn.addEventListener('click', () => this.toggle());
      b.querySelector('.wp-progress').addEventListener('click', e => {
        if (this.src.type === 'synth' || !this.src.duration) return;
        const r = e.currentTarget.getBoundingClientRect();
        this.src.seek(((e.clientX - r.left) / r.width) * this.src.duration);
      });
    }
    mount.append(root);

    this.freq = this.src.analyser ? new Uint8Array(this.src.analyser.frequencyBinCount) : null;
    if (this.canvas) { this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.canvas); }
    this.src.el?.addEventListener?.('ended', () => this.sync());
    this.last = performance.now();
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
    this.sync();
    if (autoplay) this.play();
  }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    const d = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.round(r.width * d));
    this.canvas.height = Math.max(1, Math.round(r.height * d));
  }

  play() {
    if (WorkPlayer.current && WorkPlayer.current !== this) WorkPlayer.current.pause();
    WorkPlayer.current = this;
    this.src.play();
    this.sync();
  }

  pause() { this.src.pause(); this.sync(); }
  toggle() { this.src.playing ? this.pause() : this.play(); }
  get playing() { return this.src.playing; }

  sync() {
    const p = this.src.playing;
    this.root.classList.toggle('is-playing', p);
    if (this.btn) { this.btn.innerHTML = p ? ICON.pause : ICON.play; this.btn.setAttribute('aria-label', t(p ? 'ui.pause' : 'ui.play')); }
    this.onState?.(p);
  }

  loop(now) {
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const playing = this.src.playing;
    if (playing) this.vt += dt;
    if (this.freq) {
      if (playing) this.src.analyser.getByteFrequencyData(this.freq);
      else for (let i = 0; i < this.freq.length; i++) this.freq[i] *= 0.9;
    }
    if (this.ctx2d) {
      const { width: w, height: h } = this.canvas;
      if (this.work.kind === 'video') drawVideoFrame(this.ctx2d, w, h, this.vt, this.work, this.freq);
      else drawAudioViz(this.ctx2d, w, h, this.vt, this.work, this.freq);
    }
    if (this.fill) {
      const d = this.src.duration;
      this.fill.style.width = d ? `${(this.src.position / d) * 100}%` : '0%';
      this.time.textContent = `${fmtTime(this.src.position)} / ${fmtTime(d)}`;
    }
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.src.stop();
    this.root.remove();
    if (WorkPlayer.current === this) WorkPlayer.current = null;
  }
}
