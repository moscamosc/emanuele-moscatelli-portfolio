// Arcade 8 bit: inserisci la moneta, premi PLAY, scegli un brano o un giochino musicale.
// Lo schermo è un canvas 320×240 (diventa la texture dello schermo 3D, vedi arcade3d.js).
// Qui c'è tutta la logica: comandi, brani, mini-giochi. Il 3D si limita ad ascoltare gli eventi.
import { initSite } from './site.js';
import { WORKS, code } from './data.js';
import { t, L, setLang, getLang } from './i18n.js';
import { getCtx, rng } from './audio.js';
import { createSource, workColors, roleLabel, formatLabel, kindLabel, pad2, fmtTime } from './player.js';

initSite('arcade');

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 320, H = 240;
const PF = '"Press Start 2P", monospace';
const PAL = { bg: '#0B0B1E', ink: '#151412', paper: '#EEE9DF', signal: '#FF4D1F', ochre: '#F0A41C', cobalt: '#2C46E8', sky: '#A9B8FF', dim: '#5B5F8F', blue2: '#6F86FF' };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// In gioco vanno i lavori che hanno un media vero; se non ce n'è nessuno, tutti (audio segnaposto).
const REAL = WORKS.filter(w => Object.keys(w.media || {}).length);
export const TRACKS = REAL.length ? REAL : WORKS;
const VIS = 5; // quante cartucce stanno sullo schermo

export const screenCanvas = $('screen');
const cv = screenCanvas;
const g = cv.getContext('2d');
g.imageSmoothingEnabled = false;

// Eventi per il 3D: 'btn' (detail: a|b|play|coin|up|down|left|right) e 'mode'.
export const events = new EventTarget();
const emit = (name, detail) => events.dispatchEvent(new CustomEvent(name, { detail }));

// ── Stato ─────────────────────────────────────────────────────
const S = { mode: 'attract', credit: 0, tab: 0, sel: 0, gsel: 0, src: null, paused: false, startedAt: 0, flash: 0, freq: null, tiles: [], game: null, held: { left: false, right: false } };
export const getState = () => S;
function setMode(m) { if (S.mode !== m) { S.mode = m; emit('mode', m); } }

function announce(msg) { const el = $('sr'); if (el) el.textContent = msg; }

// Punteggi migliori (se il browser lo permette)
const BEST_KEY = 'em-arcade-best';
let BEST = {};
try { BEST = JSON.parse(localStorage.getItem(BEST_KEY) || '{}'); } catch {}
function saveBest(id, score) {
  if (score > (BEST[id] || 0)) { BEST[id] = score; try { localStorage.setItem(BEST_KEY, JSON.stringify(BEST)); } catch {} return true; }
  return false;
}

// Opzioni (musica, effetti): si ricordano nel browser; la lingua la ricorda già il sito.
const OPT_KEY = 'em-arcade-opts';
const OPT = { music: 4, sfx: true };
try { Object.assign(OPT, JSON.parse(localStorage.getItem(OPT_KEY) || '{}')); } catch {}
const saveOpts = () => { try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch {} };
let musicGain = null;
const applyMusic = () => { if (musicGain) musicGain.gain.value = OPT.music / 5; if (S.src?.el && !S.src.analyser) S.src.el.volume = OPT.music / 5; };

// ── Suoni chiptune ────────────────────────────────────────────
function tone(freq, dur, when = 0, type = 'square', vol = 0.08) {
  if (!OPT.sfx || S.mode === 'game') return; // nei giochi suona solo il brano di sottofondo
  const ac = getCtx(), t0 = ac.currentTime + when;
  const o = ac.createOscillator(), gn = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  gn.gain.setValueAtTime(vol, t0);
  gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(gn).connect(ac.destination);
  o.start(t0); o.stop(t0 + dur + 0.02);
}
const SFX = {
  coin() { tone(988, 0.07); tone(1319, 0.35, 0.07); },
  move() { tone(520, 0.04); },
  ok() { tone(660, 0.06); tone(880, 0.1, 0.06); },
  back() { tone(330, 0.06); tone(220, 0.1, 0.06); },
  start() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.12, i * 0.08)); },
  no() { tone(130, 0.18, 0, 'sawtooth', 0.06); },
  over() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.16, i * 0.12, 'triangle', 0.09)); },
};

// ── Brani ─────────────────────────────────────────────────────
const trackAt = i => TRACKS[(i + TRACKS.length) % TRACKS.length];

function stopTrack() {
  closeVideo();
  if (S.src) { try { S.src.stop(); } catch {} S.src = null; }
  S.freq = null;
}

// Un video si apre a tutto schermo: prima la camera si avvicina allo schermo del cabinato, poi il video parte in qualità piena.
// Il video parte solo quando ne è caricato abbastanza per arrivare in fondo senza fermarsi:
// meglio un attimo di LOADING che audio e immagine che si inseguono.
const enoughData = el => new Promise(res => {
  const ok = () => {
    const b = el.buffered, d = el.duration;
    const ahead = b.length ? b.end(b.length - 1) - el.currentTime : 0;
    return el.readyState >= 4 || (d && ahead >= Math.min(d - el.currentTime - 0.1, 12));
  };
  if (ok()) return res();
  const t0 = performance.now();
  const check = () => { if (ok() || performance.now() - t0 > 15000) { clearInterval(iv); res(); } };
  const iv = setInterval(check, 120);
  el.addEventListener('canplaythrough', check, { once: true });
});
function openVideo(src) {
  emit('zoom', true);
  const vf = $('vfull');
  S.videoLoading = true;
  const zoomed = new Promise(r => setTimeout(r, reduced ? 50 : 900));
  Promise.all([zoomed, enoughData(src.el)]).then(async () => {
    if (S.src !== src) return;
    $('vbox')?.replaceChildren(src.el);
    $('vtitle').textContent = L(trackAt(S.sel).title).toUpperCase();
    vf?.classList.add('on', 'loading');
    src.el.currentTime = 0;
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); // la sovrimpressione è già a schermo
    if (S.src !== src) return;
    S.startedAt = performance.now();
    src.el.addEventListener('playing', () => { vf?.classList.remove('loading'); S.videoLoading = false; }, { once: true });
    if (!S.paused) src.play();
  });
}
function closeVideo() {
  emit('zoom', false);
  S.videoLoading = false;
  $('vfull')?.classList.remove('on', 'loading');
  $('vbox')?.replaceChildren();
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

// Precarica il video su cui è il cursore, così quando lo apri parte subito.
const PRE = new Map();
function warmVideo(w) {
  const src = w?.media?.video;
  if (!src || PRE.has(src) || (S.src?.el && S.src.el.src.endsWith(src))) return;
  for (const [k, v] of PRE) { v.el.removeAttribute('src'); v.el.load(); PRE.delete(k); }
  const el = document.createElement('video');
  el.crossOrigin = 'anonymous'; el.preload = 'auto'; el.playsInline = true; el.src = src;
  PRE.set(src, { el });
}

// keepMode: il brano successivo parte da solo senza buttarti fuori da un gioco.
function playTrack(i, keepMode = false) {
  stopTrack();
  S.sel = (i + TRACKS.length) % TRACKS.length;
  const w = TRACKS[S.sel];
  const ac = getCtx();
  if (!musicGain) { musicGain = ac.createGain(); musicGain.connect(ac.destination); }
  applyMusic();
  const pre = w.media?.video && PRE.get(w.media.video);
  if (pre) PRE.delete(w.media.video);
  S.src = createSource(w, { destination: musicGain, webaudio: !w.media?.video, el: pre?.el, volume: OPT.music / 5 });
  if (S.src.analyser) S.freq = new Uint8Array(S.src.analyser.frequencyBinCount);
  S.paused = false;
  S.startedAt = performance.now();
  if (S.src.type === 'video' && !keepMode) openVideo(S.src); else S.src.play();
  if (!keepMode) { setMode('play'); SFX.ok(); }
  announce(`${t('arc.sr.playing')}: ${L(w.title)}`);
}

function togglePause() {
  if (!S.src) return;
  if (S.paused) { S.src.play(); S.paused = false; } else { S.src.pause(); S.paused = true; }
  SFX.move();
}

// ── Giochini musicali ─────────────────────────────────────────
const GAMES = [
  { id: 'beat', name: 'BEAT TAP', lines: ['BEAT', 'TAP'], short: 'BTP', col: PAL.signal, fg: PAL.ink, desc: 'HIT THE NOTES ON THE BEAT OF THE SONG' },
  { id: 'catch', name: 'NOTE CATCH', lines: ['NOTE', 'CATCH'], short: 'CTH', col: PAL.ochre, fg: PAL.ink, desc: 'CATCH THE NOTES. DODGE THE NOISE' },
  { id: 'echo', name: 'ECHO', lines: ['ECHO', ''], short: 'ECH', col: PAL.cobalt, fg: PAL.paper, desc: 'WATCH THE MELODY. PLAY IT BACK' },
];

// Colore e nota di ogni corsia/pad
const DIRS = {
  left: { col: PAL.signal, f: 523, ch: '<' },
  down: { col: PAL.ochre, f: 659, ch: 'v' },
  up: { col: PAL.sky, f: 784, ch: '^' },
  right: { col: PAL.blue2, f: 988, ch: '>' },
};
const LANE_DIRS = ['left', 'down', 'up', 'right'];

// BEAT TAP — le note scendono a tempo e vanno colpite sulla linea bianca.
// Il ritmo è regolare (si legge e si anticipa); il basso del brano aggiunge note in più dove "spinge".
const HIT_Y = 190, SPAWN_Y = 30;
const beat = {
  init() { return { score: 0, combo: 0, maxCombo: 0, hp: 10, notes: [], t: 0, step: 0, next: 1.2, avg: 0.1, last: 1, over: false, newBest: false, fx: [], judge: null, lanes: [0, 0, 0, 0] }; },
  speed(G) { return 120 + Math.min(70, G.t * 1.2); },               // px/s: accelera piano col tempo
  update(G, dt) {
    G.fx = G.fx.filter(f => (f.t -= dt) > 0);
    if (G.judge && (G.judge.t -= dt) <= 0) G.judge = null;
    for (let l = 0; l < 4; l++) G.lanes[l] = Math.max(0, G.lanes[l] - dt);
    if (G.over) return;
    G.t += dt;
    const live = S.src && S.src.playing && S.src.analyser && S.freq;
    let push = false;
    if (live) {
      S.src.analyser.getByteFrequencyData(S.freq);
      let e = 0; for (let i = 1; i < 9; i++) e += S.freq[i];
      e /= 8 * 255;
      push = e > G.avg * 1.25 + 0.06;
      G.avg = G.avg * 0.96 + e * 0.04;
    }
    const beatLen = Math.max(0.34, 0.62 - G.t * 0.004);             // intervallo tra le note, sempre più fitto
    G.next -= dt;
    if (G.next <= 0) {
      G.next += beatLen; G.step++;
      const skip = G.step % 8 === 7 && Math.random() < 0.6;          // una pausa ogni tanto, per respirare
      if (!skip) {
        G.last = (G.last + 1 + Math.floor(Math.random() * 3)) % 4;
        G.notes.push({ lane: G.last, y: SPAWN_Y });
        if (push && G.t > 12 && Math.random() < 0.35) G.notes.push({ lane: (G.last + 2) % 4, y: SPAWN_Y }); // accordo
      }
    }
    const v = this.speed(G);
    for (const n of G.notes) n.y += v * dt;
    for (let i = G.notes.length - 1; i >= 0; i--) {
      if (G.notes[i].y > HIT_Y + 26) {
        G.notes.splice(i, 1); G.combo = 0; G.hp--; G.judge = { s: 'MISS', c: PAL.signal, t: 0.5 };
        if (G.hp <= 0) { G.over = true; G.newBest = saveBest('beat', G.score); announce(`Game over. ${G.score}`); }
      }
    }
  },
  input(G, dir) {
    if (G.over) return;
    const lane = LANE_DIRS.indexOf(dir);
    if (lane < 0) return;
    G.lanes[lane] = 0.12;
    let best = null;
    for (const n of G.notes) if (n.lane === lane && Math.abs(n.y - HIT_Y) < 26 && (!best || Math.abs(n.y - HIT_Y) < Math.abs(best.y - HIT_Y))) best = n;
    if (!best) return;                                               // tasto a vuoto: nessuna penalità
    const off = Math.abs(best.y - HIT_Y), perfect = off < 9;
    G.notes.splice(G.notes.indexOf(best), 1);
    G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
    G.score += (perfect ? 150 : 100) * (1 + Math.floor(G.combo / 10));
    if (G.combo % 10 === 0) G.hp = Math.min(10, G.hp + 1);
    G.judge = perfect ? { s: 'PERFECT', c: PAL.ochre, t: 0.45 } : { s: 'GOOD', c: PAL.sky, t: 0.45 };
    G.fx.push({ x: 100 + lane * 40, y: HIT_Y, t: 0.25, c: DIRS[dir].col });
  },
  tap(G, x) { const lane = Math.floor((x - 80) / 40); if (lane >= 0 && lane < 4) this.input(G, LANE_DIRS[lane]); },
  onA(G) { if (G.over) S.game.G = this.init(); },
  draw(G, time) {
    rect(80, 28, 160, 190, '#10103a');
    for (let l = 0; l < 4; l++) {
      if (G.lanes[l] > 0) { g.globalAlpha = G.lanes[l] * 3; rect(80 + l * 40, 28, 40, 190, DIRS[LANE_DIRS[l]].col); g.globalAlpha = 1; }
      rect(80 + l * 40, 28, 1, 190, PAL.dim);
    }
    rect(240, 28, 1, 190, PAL.dim);
    rect(80, HIT_Y - 2, 160, 4, PAL.paper);
    for (let l = 0; l < 4; l++) {
      const d = DIRS[LANE_DIRS[l]];
      frame(84 + l * 40, HIT_Y - 7, 32, 14, d.col, 1);
      txt(d.ch, 100 + l * 40, 200, 8, d.col, 'center');
    }
    for (const n of G.notes) {
      const x = 84 + n.lane * 40, c = DIRS[LANE_DIRS[n.lane]].col;
      g.fillStyle = PAL.ink; g.fillRect(x, n.y - 6, 32, 12);           // posizione non arrotondata: scorrimento fluido
      g.fillStyle = c; g.fillRect(x + 2, n.y - 4, 28, 8);
      g.fillStyle = PAL.paper; g.fillRect(x + 4, n.y - 3, 10, 2);
    }
    for (const f of G.fx) { const r = (0.25 - f.t) * 90; g.globalAlpha = f.t * 3; frame(f.x - r / 2, f.y - r / 2, r, r, f.c, 2); g.globalAlpha = 1; }
    if (G.judge) txt(G.judge.s, 160, 150, 8, G.judge.c, 'center');
    txt('SCORE', 8, 30, 8, PAL.sky); txt(String(G.score).padStart(6, '0'), 8, 42, 8, PAL.paper);
    txt('COMBO', 8, 66, 8, PAL.sky); txt(String(G.combo), 8, 78, 16, PAL.ochre);
    txt('ENERGY', 248, 30, 8, PAL.sky);
    for (let i = 0; i < 10; i++) rect(248, 44 + (9 - i) * 12, 18, 9, i < G.hp ? (G.hp <= 3 ? PAL.signal : PAL.ochre) : '#25254f');
    if (G.over) overlay(`GAME OVER`, `SCORE ${G.score}`, G.newBest ? 'NEW BEST!' : `BEST ${BEST.beat || 0}`, time);
    else if (G.t < 3.5) { rect(70, 104, 180, 30, PAL.ink); txt('ARROWS ON THE LINE', 160, 108, 8, PAL.paper, 'center'); txt('OR TAP THE LANES', 160, 120, 8, PAL.sky, 'center'); }
  },
};

// NOTE CATCH — raccogli le note, evita il rumore. Movimento con accelerazione, tocco = vai lì.
const catcher = {
  init() { return { x: 160, v: 0, target: null, w: 46, lives: 3, score: 0, streak: 0, items: [], spawn: 0.8, t: 0, over: false, newBest: false, flashT: 0, pops: [] }; },
  update(G, dt) {
    G.pops = G.pops.filter(p => (p.t -= dt) > 0);
    if (G.over) return;
    G.t += dt; G.flashT = Math.max(0, G.flashT - dt);
    const dir = (S.held.right ? 1 : 0) - (S.held.left ? 1 : 0);
    if (dir) { G.target = null; G.v = clamp(G.v + dir * 2600 * dt, -300, 300); }
    else if (G.target != null) { const d = G.target - G.x; G.v = clamp(d * 14, -320, 320); if (Math.abs(d) < 1) G.target = null; }
    else G.v *= Math.pow(0.0005, dt);                                // si ferma in fretta ma senza scatti
    G.x = clamp(G.x + G.v * dt, 26, 294);
    if ((G.x <= 26 && G.v < 0) || (G.x >= 294 && G.v > 0)) G.v = 0;
    G.spawn -= dt;
    if (G.spawn <= 0) {
      G.spawn = Math.max(0.42, 0.9 - G.score / 700);
      const bomb = Math.random() < Math.min(0.24, 0.08 + G.score / 2500);
      G.items.push({ x: 20 + Math.random() * 280, y: -12, bomb, v: 62 + Math.min(70, G.score * 0.12) + Math.random() * 18 });
    }
    for (const it of G.items) it.y += it.v * dt;
    for (let i = G.items.length - 1; i >= 0; i--) {
      const it = G.items[i];
      const at = it.y + 10 >= 206 && it.y <= 218 && Math.abs(it.x - G.x) < G.w / 2 + 6;
      if (at) {
        G.items.splice(i, 1);
        if (it.bomb) {
          G.lives--; G.streak = 0; G.flashT = 0.25;
          if (G.lives <= 0) { G.over = true; G.newBest = saveBest('catch', G.score); announce(`Game over. ${G.score}`); }
        } else {
          G.streak++; const pts = 10 * (1 + Math.floor(G.streak / 5)); G.score += pts;
          G.pops.push({ x: it.x, y: 196, s: '+' + pts, t: 0.5 });
        }
      } else if (it.y > 244) { if (!it.bomb) G.streak = 0; G.items.splice(i, 1); }
    }
  },
  input(G, dir, fromKey) { if (G.over || fromKey) return; if (dir === 'left' || dir === 'right') G.target = clamp((G.target ?? G.x) + (dir === 'left' ? -36 : 36), 26, 294); },
  tap(G, x) { if (!G.over) G.target = clamp(x, 26, 294); },
  onA(G) { if (G.over) S.game.G = this.init(); },
  draw(G, time) {
    if (G.flashT > 0) { g.globalAlpha = G.flashT * 2; rect(0, 0, W, H, PAL.signal); g.globalAlpha = 1; }
    txt('SCORE', 8, 8, 8, PAL.sky); txt(String(G.score).padStart(6, '0'), 8, 20, 8, PAL.paper);
    txt('x' + (1 + Math.floor(G.streak / 5)), 160, 8, 8, PAL.ochre, 'center');
    for (let i = 0; i < 3; i++) rect(W - 24 - i * 14, 10, 10, 10, i < G.lives ? PAL.signal : '#25254f');
    for (const it of G.items) {
      const x = Math.round(it.x), y = it.y;
      g.fillStyle = it.bomb ? PAL.signal : PAL.paper;
      if (it.bomb) { g.fillRect(x - 7, y, 14, 14); g.fillStyle = PAL.ink; for (let k = 0; k < 4; k++) { g.fillRect(x - 6 + k * 3, y + 1 + k * 3, 3, 3); g.fillRect(x + 3 - k * 3, y + 1 + k * 3, 3, 3); } }
      else { g.fillRect(x - 1, y, 2, 11); g.fillRect(x + 1, y, 6, 2); g.fillStyle = PAL.ochre; g.fillRect(x - 6, y + 8, 7, 5); }
    }
    for (const p of G.pops) { g.globalAlpha = p.t * 2; txt(p.s, p.x, p.y - (0.5 - p.t) * 30, 8, PAL.ochre, 'center'); g.globalAlpha = 1; }
    const x = G.x - G.w / 2;
    g.fillStyle = PAL.paper; g.fillRect(x, 212, G.w, 6); g.fillStyle = PAL.ink; g.fillRect(x + 2, 214, G.w - 4, 2);
    g.fillStyle = PAL.signal; g.fillRect(G.x - 4, 208, 8, 4);
    if (G.over) overlay('GAME OVER', `SCORE ${G.score}`, G.newBest ? 'NEW BEST!' : `BEST ${BEST.catch || 0}`, time);
    else if (G.t < 3.5) { rect(60, 104, 200, 30, PAL.ink); txt('HOLD < > TO MOVE', 160, 108, 8, PAL.paper, 'center'); txt('OR TAP WHERE TO GO', 160, 120, 8, PAL.sky, 'center'); }
  },
};

// ECHO — guarda la sequenza e ripetila. Parte da solo; la sequenza accelera piano.
const PADS = {
  up: { cx: 160, cy: 72, col: PAL.ochre },
  left: { cx: 100, cy: 132, col: PAL.signal },
  right: { cx: 220, cy: 132, col: PAL.blue2 },
  down: { cx: 160, cy: 192, col: PAL.sky },
};
const echo = {
  init() { return { seq: [], state: 'intro', stage: 'off', i: 0, timer: 1.0, pos: 0, lit: null, litT: 0, score: 0, newBest: false, wrong: null }; },
  start(G) { G.seq = [LANE_DIRS[Math.floor(Math.random() * 4)]]; G.state = 'show'; G.stage = 'off'; G.i = 0; G.timer = 0.5; G.lit = null; G.score = 0; G.newBest = false; G.wrong = null; },
  light(G, dir, dur) { G.lit = dir; G.litT = dur; },
  update(G, dt) {
    if (G.litT > 0 && (G.litT -= dt) <= 0) G.lit = null;
    const on = Math.max(0.22, 0.42 - G.seq.length * 0.015), off = Math.max(0.08, 0.16 - G.seq.length * 0.005);
    if (G.state === 'intro') { if ((G.timer -= dt) <= 0) this.start(G); }
    else if (G.state === 'show') {
      G.timer -= dt;
      if (G.timer <= 0) {
        if (G.stage === 'on') { G.lit = null; G.stage = 'off'; G.timer = off; G.i++; }
        else if (G.i >= G.seq.length) { G.state = 'input'; G.pos = 0; announce('Your turn'); }
        else { this.light(G, G.seq[G.i], on); G.stage = 'on'; G.timer = on; }
      }
    } else if (G.state === 'next') {
      G.timer -= dt;
      if (G.timer <= 0) { G.seq.push(LANE_DIRS[Math.floor(Math.random() * 4)]); G.state = 'show'; G.stage = 'off'; G.i = 0; G.timer = 0.25; }
    }
  },
  input(G, dir) {
    if (G.state !== 'input' || !PADS[dir]) return;
    this.light(G, dir, 0.18);
    if (dir === G.seq[G.pos]) {
      G.pos++;
      if (G.pos >= G.seq.length) { G.score = G.seq.length; G.state = 'next'; G.timer = 0.6; }
    } else {
      G.wrong = G.seq[G.pos]; G.state = 'over'; G.score = G.seq.length - 1; G.newBest = saveBest('echo', G.score); announce(`Game over. ${G.score}`);
    }
  },
  tap(G, x, y) { for (const [d, p] of Object.entries(PADS)) if (Math.abs(x - p.cx) < 32 && Math.abs(y - p.cy) < 32) return this.input(G, d); },
  onA(G) { if (G.state === 'over') this.start(G); },
  draw(G, time) {
    for (const [d, p] of Object.entries(PADS)) {
      const on = G.lit === d || (G.state === 'over' && G.wrong === d && blink(time));
      rect(p.cx - 28 + 3, p.cy - 28 + 3, 56, 56, PAL.ink);
      rect(p.cx - 28, p.cy - 28, 56, 56, on ? p.col : '#1b1b46');
      frame(p.cx - 28, p.cy - 28, 56, 56, on ? PAL.paper : p.col, 2);
      txt(DIRS[d].ch, p.cx, p.cy - 8, 16, on ? PAL.ink : p.col, 'center', false);
    }
    txt(`ROUND ${Math.max(1, G.seq.length)}`, 160, 8, 8, PAL.sky, 'center');
    txt(`SCORE ${G.score}`, 8, 8, 8, PAL.paper);
    if (G.state === 'input') for (let k = 0; k < G.seq.length; k++) rect(160 - G.seq.length * 4 + k * 8, 22, 6, 4, k < G.pos ? PAL.ochre : '#25254f');
    const msg = { intro: 'GET READY', show: 'WATCH', next: 'NICE!', input: 'YOUR TURN', over: '' }[G.state];
    if (msg) txt(msg, 160, 112, 8, G.state === 'input' ? PAL.paper : PAL.ochre, 'center');
    if (G.state === 'over') overlay('GAME OVER', `SCORE ${G.score}`, G.newBest ? 'NEW BEST!' : `BEST ${BEST.echo || 0}`, time);
  },
};
const IMPL = { beat, catch: catcher, echo };

function overlay(title, line1, line2, time) {
  rect(50, 80, 220, 80, PAL.ink); frame(50, 80, 220, 80, PAL.paper, 2);
  txt(title, 160, 90, 16, PAL.signal, 'center');
  txt(line1, 160, 118, 8, PAL.paper, 'center');
  txt(line2, 160, 132, 8, PAL.ochre, 'center');
  if (blink(time)) txt('A RETRY   B BACK', 160, 146, 8, PAL.sky, 'center');
}

// Nei giochi suona un lavoro audio a caso (i video restano per la visione a tutto schermo).
function randomAudio(not) {
  const ids = TRACKS.map((w, i) => (w.media?.video ? -1 : i)).filter(i => i >= 0 && i !== not);
  return ids.length ? ids[Math.floor(Math.random() * ids.length)] : (not ?? 0);
}
function startGame(i) {
  const def = GAMES[(i + GAMES.length) % GAMES.length];
  S.gsel = GAMES.indexOf(def);
  if (!S.src || S.src.type === 'video') playTrack(randomAudio(), true); // si gioca sempre con un brano che suona
  S.game = { id: def.id, G: IMPL[def.id].init() };
  setMode('game');
  SFX.start();
  announce(def.name);
}

// ── Comandi ───────────────────────────────────────────────────
function syncCoinUI() {
  $('bCoin')?.classList.toggle('need', S.credit < 1);
  $('bPlay')?.setAttribute('aria-disabled', String(S.credit < 1));
}

export function insertCoin() {
  emit('btn', 'coin');
  S.credit = Math.min(9, S.credit + 1);
  SFX.coin();
  S.flash = 0.35;
  if (S.mode === 'attract') setMode('ready');
  syncCoinUI();
  announce(t('arc.sr.ready'));
}

function refuse() { SFX.no(); emit('refuse'); }

export function pressA() {
  getCtx(); emit('btn', 'a');
  if (S.mode === 'attract') return refuse();
  if (S.mode === 'ready') { SFX.start(); setMode('home'); announce(t('arc.sr.home')); return; }
  if (S.mode === 'home') return homeSelect();
  if (S.mode === 'options') { if (OPTS[S.opt] === 'back') { setMode('home'); SFX.back(); } else optChange(1, true); return; }
  if (S.mode === 'select') { S.tab === 0 ? playTrack(S.sel) : startGame(S.gsel); return; }
  if (S.mode === 'play') return togglePause();
  if (S.mode === 'game') IMPL[S.game.id].onA(S.game.G);
}

export function pressPlay() {
  getCtx(); emit('btn', 'play');
  if (S.credit < 1) return refuse();
  if (S.mode === 'ready') return pressA();
  pressA();
}

export function pressB() {
  getCtx(); emit('btn', 'b');
  if (S.mode === 'game') { S.game = null; setMode('select'); S.tab = 1; SFX.back(); }
  else if (S.mode === 'play') { if (S.src && S.src.type === 'video') stopTrack(); setMode('select'); S.tab = 0; SFX.back(); }
  else if (S.mode === 'options') { setMode('home'); SFX.back(); }
  else if (S.mode === 'select') { setMode('home'); SFX.back(); }
  else if (S.mode === 'home') { if (S.src) setMode('play'); else setMode('ready'); SFX.back(); }
}

export function press(dir, fromKey = false) {
  getCtx(); emit('btn', dir);
  if (S.mode === 'game') { IMPL[S.game.id].input(S.game.G, dir, fromKey); return; }
  if (S.mode === 'home') {
    if (dir === 'up' || dir === 'down') { S.menu = (S.menu + (dir === 'up' ? -1 : 1) + MENU.length) % MENU.length; SFX.move(); }
    return;
  }
  if (S.mode === 'options') {
    if (dir === 'up' || dir === 'down') { S.opt = (S.opt + (dir === 'up' ? -1 : 1) + OPTS.length) % OPTS.length; SFX.move(); }
    else optChange(dir === 'left' ? -1 : 1);
    return;
  }
  if (S.mode === 'select') {
    if (dir === 'up' || dir === 'down') return;
    const d = dir === 'left' ? -1 : 1, n = S.tab ? GAMES.length : TRACKS.length;
    if (S.tab) S.gsel = (S.gsel + d + n) % n; else S.sel = (S.sel + d + n) % n;
    SFX.move();
    announce(S.tab ? GAMES[S.gsel].name : L(trackAt(S.sel).title));
    if (!S.tab) warmVideo(trackAt(S.sel));
  } else if (S.mode === 'play' && (dir === 'left' || dir === 'right')) playTrack(S.sel + (dir === 'left' ? -1 : 1));
}

// Menu iniziale a testo, in verticale: lavori, giochi, opzioni, salva ed esci.
const MENU = ['arc.menu.works', 'arc.menu.games', 'arc.menu.options', 'arc.menu.exit'];
const OPTS = ['music', 'sfx', 'lang', 'back'];
S.menu = 0; S.opt = 0;

function homeSelect() {
  SFX.ok();
  if (S.menu === 0) { S.tab = 0; setMode('select'); announce(L(trackAt(S.sel).title)); warmVideo(trackAt(S.sel)); }
  else if (S.menu === 1) { S.tab = 1; setMode('select'); announce(GAMES[S.gsel].name); }
  else if (S.menu === 2) { S.opt = 0; setMode('options'); announce(t('arc.menu.options')); }
  else saveAndExit();
}

function optChange(d, wrapMusic = false) {
  const k = OPTS[S.opt];
  if (k === 'music') { OPT.music = wrapMusic && OPT.music >= 5 ? 0 : clamp(OPT.music + d, 0, 5); applyMusic(); }
  else if (k === 'sfx') OPT.sfx = !OPT.sfx;
  else if (k === 'lang') setLang(getLang() === 'it' ? 'en' : 'it');
  else return;
  saveOpts(); SFX.move();
}

// Salva (opzioni e record) e torna alla schermata "INSERT COIN".
function saveAndExit() {
  saveOpts();
  try { localStorage.setItem(BEST_KEY, JSON.stringify(BEST)); } catch {}
  stopTrack(); S.game = null; S.credit = 0; S.menu = 0; syncCoinUI();
  S.flash = 0.25; SFX.back(); setMode('attract');
  announce(t('arc.saved'));
}

// Comandi del video a tutto schermo
$('vPlay')?.addEventListener('click', e => { e.stopPropagation(); togglePause(); });
$('vClose')?.addEventListener('click', e => { e.stopPropagation(); pressB(); });
$('vFs')?.addEventListener('click', e => { e.stopPropagation(); try { document.fullscreenElement ? document.exitFullscreen() : $('vfull').requestFullscreen(); } catch {} });
$('vProg')?.addEventListener('click', e => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(), d = S.src?.duration; if (d) S.src.seek(((e.clientX - r.left) / r.width) * d); });
$('vbox')?.addEventListener('click', () => pressA());

export const controls = { insertCoin, pressA, pressB, pressPlay, press, screenTap };

// Tasti a schermo: scattano appena li tocchi; ◀ ▶ si possono tenere premuti (Note Catch).
// Il "click" resta per chi li usa da tastiera (Tab + Invio), che ha detail 0.
const hudBtn = (id, fn, hold) => {
  const b = $(id); if (!b) return;
  b.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); b.setPointerCapture?.(e.pointerId);
    if (hold) S.held[hold] = true;
    fn();
  });
  const up = () => { if (hold) S.held[hold] = false; };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, up);
  b.addEventListener('click', e => { if (e.detail === 0) fn(); });
  b.addEventListener('contextmenu', e => e.preventDefault());
};
hudBtn('bCoin', insertCoin); hudBtn('bPlay', pressPlay); hudBtn('bA', pressA); hudBtn('bB', pressB);
for (const d of ['Up', 'Down', 'Left', 'Right']) hudBtn('b' + d, () => press(d.toLowerCase(), true), d === 'Left' ? 'left' : d === 'Right' ? 'right' : null);

const ARROWS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const KEY_A = new Set(['z', 'Z', 'a', 'A']), KEY_B = new Set(['x', 'X', 'b', 'B']);
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  const onBtn = !!e.target.closest?.('button');
  if (ARROWS[k]) {
    e.preventDefault();
    if (k === 'ArrowLeft') S.held.left = true;
    if (k === 'ArrowRight') S.held.right = true;
    if (e.repeat && S.mode === 'game') return;
    press(ARROWS[k], true);
  } else if ((k === 'Enter' || k === ' ') && !onBtn) { e.preventDefault(); if (!e.repeat) pressA(); }
  else if (KEY_A.has(k)) { if (!e.repeat) pressA(); }
  else if (KEY_B.has(k) || k === 'Escape' || k === 'Backspace') { if (!e.repeat) pressB(); }
  else if (k === 'c' || k === 'C' || k === '5') insertCoin();
});
addEventListener('keyup', e => { if (e.key === 'ArrowLeft') S.held.left = false; if (e.key === 'ArrowRight') S.held.right = false; });
addEventListener('blur', () => { S.held.left = S.held.right = false; });

// Tocco sullo schermo (x, y in pixel dello schermo 320×240).
export function screenTap(x, y) {
  getCtx();
  if (S.mode === 'attract') return refuse();
  if (S.mode === 'home' || S.mode === 'options') {
    const hit = S.tiles.find(tl => x >= tl.x && x < tl.x + tl.w && y >= tl.y && y < tl.y + tl.h);
    if (!hit) return;
    const key = S.mode === 'home' ? 'menu' : 'opt';
    if (S[key] === hit.i) return pressA();
    S[key] = hit.i; SFX.move();
    return;
  }
  if (S.mode === 'select') {
    const hit = S.tiles.find(tl => x >= tl.x && x < tl.x + tl.w && y >= tl.y - 4 && y < tl.y + tl.h);
    if (hit) {
      if (hit.i === (S.tab ? S.gsel : S.sel)) return pressA();
      if (S.tab) S.gsel = hit.i; else { S.sel = hit.i; warmVideo(trackAt(S.sel)); }
      SFX.move(); return;
    }
    if (y > 130) pressA();
    return;
  }
  if (S.mode === 'game') {
    const impl = IMPL[S.game.id];
    if (impl.tap) impl.tap(S.game.G, x, y);
    const G = S.game.G;
    if (G.over || G.state === 'over') pressA();
    return;
  }
  pressA();
}

// ── Disegno ───────────────────────────────────────────────────
function txt(s, x, y, size, color, align = 'left', shadow = true) {
  g.font = `${size}px ${PF}`; g.textAlign = align; g.textBaseline = 'top';
  if (shadow) { g.fillStyle = PAL.ink; const o = Math.max(1, Math.round(size / 8)); g.fillText(s, x + o, y + o); }
  g.fillStyle = color; g.fillText(s, x, y);
}
function rect(x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
function frame(x, y, w, h, c, n = 2) { rect(x, y, w, n, c); rect(x, y + h - n, w, n, c); rect(x, y, n, h, c); rect(x + w - n, y, n, h, c); }

function wrap(s, maxChars, maxLines) {
  const out = []; let line = '';
  for (const wd of s.split(/\s+/)) {
    const test = line ? `${line} ${wd}` : wd;
    if (test.length > maxChars && line) { out.push(line); line = wd; } else line = test;
  }
  if (line) out.push(line);
  if (out.length > maxLines) { out.length = maxLines; out[maxLines - 1] = out[maxLines - 1].slice(0, maxChars - 1) + '.'; }
  return out;
}

const rnd = rng(7);
const STARS = Array.from({ length: 46 }, () => ({ x: Math.floor(rnd() * W), y: rnd() * H, s: rnd() < 0.2 ? 2 : 1, v: 4 + rnd() * 14, c: rnd() < 0.5 ? PAL.sky : PAL.paper }));

function drawStars(time) {
  for (const st of STARS) {
    const y = reduced ? st.y : (st.y + time * st.v) % H;
    g.globalAlpha = 0.35 + 0.35 * ((Math.floor(time * 2 + st.x) % 2) | 0);
    rect(st.x, y, st.s, st.s, st.c);
  }
  g.globalAlpha = 1;
}

const blink = time => reduced || Math.floor(time * 2) % 2 === 0;

function drawBars(time, y0, n, bw, color, color2) {
  for (let i = 0; i < n; i++) {
    const hgt = Math.round(((Math.sin(time * 3 + i * 0.7) + Math.sin(time * 1.7 + i * 1.3) + 2) / 4) * 36 / 4) * 4 + 4;
    for (let b = 0; b < hgt; b += 5) rect(8 + i * (bw + 2), y0 - b, bw, 4, b > 24 ? color2 : color);
  }
}

// riga "NOW: titolo" in basso, per le schermate di gioco e di scelta
function nowLine(y, align = 'right', x = W - 8) {
  if (S.src) txt(('NOW ' + L(trackAt(S.sel).title).toUpperCase()).slice(0, 22), x, y, 8, PAL.sky, align);
  else txt('NO MUSIC PLAYING', x, y, 8, PAL.dim, align);
}

function screenAttract(time) {
  txt('1UP', 8, 8, 8, PAL.signal); txt('00', 40, 8, 8, PAL.paper);
  txt('HI-SCORE', 160, 8, 8, PAL.signal, 'center'); txt(String(TRACKS.length).padStart(2, '0') + ' TRK', W - 8, 8, 8, PAL.sky, 'right');
  txt('EMANUELE', 160, 38, 24, PAL.signal, 'center');
  txt('MOSCATELLI', 160, 70, 24, PAL.ochre, 'center');
  txt('SOUND DESIGN', 160, 108, 8, PAL.sky, 'center');
  drawBars(time, 168, 26, 8, PAL.cobalt, PAL.sky);
  if (blink(time)) txt('INSERT COIN', 160, 188, 16, PAL.paper, 'center');
  txt(`CREDIT ${pad2(S.credit)}`, 160, 224, 8, PAL.sky, 'center');
}

function screenReady(time) {
  txt('EMANUELE MOSCATELLI', 160, 14, 8, PAL.sky, 'center');
  txt('PRESS', 160, 62, 16, PAL.ochre, 'center');
  if (blink(time)) txt('PLAY', 160, 92, 40, PAL.paper, 'center');
  txt(t('arc.toChoose'), 160, 150, 8, PAL.sky, 'center');
  drawBars(time, 206, 26, 8, PAL.cobalt, PAL.sky);
  txt(`CREDIT ${pad2(S.credit)}`, 160, 224, 8, PAL.sky, 'center');
}

// Primo schermo dopo PLAY: menu verticale a testo.
function screenHome(time) {
  txt('EMANUELE MOSCATELLI', 160, 12, 8, PAL.sky, 'center');
  txt('MENU', 160, 28, 16, PAL.ochre, 'center');
  S.tiles = [];
  MENU.forEach((key, i) => {
    const y = 68 + i * 34, on = S.menu === i;
    S.tiles.push({ x: 12, y: y - 7, w: 296, h: 30, i });
    if (on) { rect(12, y - 7, 296, 30, '#1b1b46'); if (blink(time)) txt('>', 20, y, 16, PAL.ochre); }
    txt(t(key), 56, y, 16, on ? PAL.paper : PAL.sky);
  });
  if (S.src) txt(('NOW ' + L(trackAt(S.sel).title).toUpperCase()).slice(0, 30), 160, 208, 8, PAL.sky, 'center');
  txt('UP/DN PICK  A GO  B BACK', 160, 224, 8, PAL.dim, 'center');
}

function screenOptions(time) {
  txt(t('arc.menu.options'), 160, 14, 16, PAL.ochre, 'center');
  const rows = [[t('arc.opt.music'), ''], [t('arc.opt.sfx'), OPT.sfx ? t('arc.on') : t('arc.off')], [t('arc.opt.lang'), getLang().toUpperCase()], [t('arc.opt.back'), '']];
  S.tiles = [];
  rows.forEach(([label, val], i) => {
    const y = 68 + i * 34, on = S.opt === i;
    S.tiles.push({ x: 12, y: y - 7, w: 296, h: 30, i });
    if (on) { rect(12, y - 7, 296, 30, '#1b1b46'); if (blink(time)) txt('>', 20, y, 16, PAL.ochre); }
    txt(label, 56, y, 16, on ? PAL.paper : PAL.sky);
    if (i === 0) for (let b = 0; b < 5; b++) rect(196 + b * 22, y + 1, 16, 14, b < OPT.music ? PAL.ochre : '#25254f');
    else if (val) txt(val, 300, y, 16, on ? PAL.ochre : PAL.paper, 'right');
  });
  txt('< > CHANGE  B BACK', 160, 224, 8, PAL.dim, 'center');
}

// Lista del bottone scelto: i lavori (si ascoltano) oppure i giochi (si gioca con un disco che suona).
function screenSelect(time) {
  const list = S.tab ? GAMES : TRACKS, cur = S.tab ? S.gsel : S.sel;
  txt(S.tab ? t('arc.games') : `${t('arc.my')} ${t('arc.works')}`, 160, 8, 16, S.tab ? PAL.sky : PAL.ochre, 'center');
  if (!S.tab && S.src) txt(('NOW ' + L(trackAt(S.sel).title).toUpperCase()).slice(0, 30), 160, 28, 8, PAL.sky, 'center');
  const n = list.length, m = Math.min(n, VIS), first = n > VIS ? clamp(cur - 2, 0, n - VIS) : 0;
  const TW = 52, GAP = 6, total = m * TW + (m - 1) * GAP, x0 = Math.round((W - total) / 2), h = 72;
  S.tiles = [];
  for (let k = 0; k < m; k++) {
    const i = first + k, on = i === cur;
    const x = x0 + k * (TW + GAP), y = on ? 44 + (reduced ? 0 : Math.round(Math.sin(time * 6)) * 2) : 50;
    S.tiles.push({ x, y: 50, w: TW, h, i, tab: S.tab });
    rect(x + 3, y + 3, TW, h, PAL.ink);
    if (S.tab) {
      const gm = list[i];
      rect(x, y, TW, h, gm.col);
      txt(gm.lines[0], x + TW / 2, y + 24, 8, gm.fg, 'center', false);
      if (gm.lines[1]) txt(gm.lines[1], x + TW / 2, y + 38, 8, gm.fg, 'center', false);
    } else {
      const w = list[i], c = workColors(w);
      rect(x, y, TW, h, c.bg);
      for (let b = 0; b < 4; b++) rect(x + 6 + b * 11, y + h - 6 - (b % 2 ? 14 : 8) - b * 2, 8, (b % 2 ? 14 : 8) + b * 2, c.fg);
      txt(pad2(w.n), x + TW / 2, y + 10, 16, c.fg, 'center', false);
      txt(code(w), x + TW / 2, y + 32, 8, c.fg, 'center', false);
      if (S.src && S.sel === i) txt('>', x + 4, y + 2, 8, c.fg, 'left', false);
    }
    frame(x - 2, y - 2, TW + 4, h + 4, on ? (blink(time) ? PAL.paper : PAL.ochre) : PAL.dim, 2);
  }
  if (first > 0) txt('<', 2, 76, 16, PAL.ochre);
  if (first + VIS < n) txt('>', W - 18, 76, 16, PAL.ochre);

  rect(8, 134, 304, 82, PAL.ink); frame(8, 134, 304, 82, S.tab ? PAL.ochre : PAL.sky, 2);
  if (S.tab) {
    const gm = GAMES[S.gsel];
    txt(gm.name, 16, 142, 16, PAL.paper);
    wrap(gm.desc, 36, 2).forEach((l, i) => txt(l, 16, 164 + i * 12, 8, PAL.sky));
    txt(`BEST ${BEST[gm.id] || 0}`, 16, 192, 8, PAL.ochre);
    txt('A RANDOM WORK PLAYS ALONG', 16, 203, 8, PAL.dim);
  } else {
    const w = trackAt(S.sel);
    const lines = wrap(L(w.title).toUpperCase(), 17, 2);
    lines.forEach((l, i) => txt(l, 16, 142 + i * 18, 16, PAL.paper));
    let y = 142 + lines.length * 18 + 6;
    for (const l of [`${kindLabel(w)} / ${formatLabel(w)}`, [L(w.client), w.year].filter(Boolean).join(' ')]) { txt(l.toUpperCase(), 16, y, 8, PAL.sky); y += 11; }
  }
  txt('< > PICK  A GO  B BACK', 160, 224, 8, PAL.paper, 'center');
}

const vtmp = document.createElement('canvas'); vtmp.width = 160; vtmp.height = 90;
const vctx = vtmp.getContext('2d');

function screenVideo(time, w, c, src) {
  rect(0, 0, W, H, PAL.ink);
  const el = src.el;
  if (el && el.readyState >= 2) {
    vctx.drawImage(el, 0, 0, 160, 90);          // si riduce con sfumatura...
    g.drawImage(vtmp, 0, 0, W, 180);            // ...e si ingrandisce a blocchi: effetto 8 bit
  } else if (blink(time)) txt('LOADING', 160, 82, 16, PAL.paper, 'center');
  rect(0, 180, W, 2, c.bg);
  const title = L(w.title).toUpperCase();
  txt(title.length > 19 ? title.slice(0, 38) : title, 8, 188, title.length > 19 ? 8 : 16, PAL.paper);
  const d = src.duration || 0, p = d ? clamp(src.position / d, 0, 1) : 0, seg = 38;
  for (let i = 0; i < seg; i++) rect(8 + i * 8, 208, 7, 6, i < Math.round(p * seg) ? c.bg : '#25254f');
  txt(`${fmtTime(src.position || 0)} / ${fmtTime(d)}`, 8, 219, 8, PAL.sky);
  txt(`TRK ${S.sel + 1}/${TRACKS.length}`, W - 8, 219, 8, PAL.sky, 'right');
  txt('< > TRACK  A PAUSE  B MENU', 160, 231, 8, PAL.dim, 'center');
  if (S.paused) { rect(100, 70, 120, 36, PAL.ink); frame(100, 70, 120, 36, PAL.paper, 2); if (blink(time)) txt('PAUSED', 160, 82, 16, PAL.paper, 'center', false); }
}

function screenPlay(time) {
  const w = trackAt(S.sel), c = workColors(w), src = S.src;
  if (src && src.type === 'video') return screenVideo(time, w, c, src);
  rect(0, 0, W, H, c.bg);
  g.globalAlpha = 0.08;
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 16 : 0; x < W; x += 32) rect(x, y, 16, 16, c.fg);
  g.globalAlpha = 1;

  txt(pad2(w.n), 8, 10, 64, c.fg, 'left', false);
  if (S.paused || blink(time)) txt('NOW PLAYING', 160, 14, 8, c.fg, 'left', false);
  txt(`${code(w)} / ${kindLabel(w)}`.toUpperCase(), 160, 30, 8, c.fg, 'left', false);
  txt(roleLabel(w).toUpperCase().slice(0, 20), 160, 44, 8, c.fg, 'left', false);
  txt(String(w.year), 160, 58, 8, c.fg, 'left', false);
  const lines = wrap(L(w.title).toUpperCase(), 18, 2);
  lines.forEach((l, i) => txt(l, 8, 84 + i * 18, 16, c.fg, 'left', false));

  const n = 26, base = 192;
  if (src?.analyser && S.freq) {
    if (src.playing) src.analyser.getByteFrequencyData(S.freq);
    else for (let i = 0; i < S.freq.length; i++) S.freq[i] *= 0.9;
  }
  for (let i = 0; i < n; i++) {
    const v = S.freq ? S.freq[clamp(Math.floor(2 + Math.pow(i / n, 1.7) * S.freq.length * 0.4), 0, S.freq.length - 1)] / 255 : 0;
    const blocks = Math.max(1, Math.round(v * v * 1.15 * 10));
    for (let b = 0; b < blocks; b++) rect(4 + i * 12, base - (b + 1) * 6, 10, 5, b >= 8 ? PAL.signal : c.fg);
  }

  const d = src?.duration || 0, p = d ? clamp(src.position / d, 0, 1) : 0, seg = 38;
  for (let i = 0; i < seg; i++) rect(8 + i * 8, 198, 7, 7, i < Math.round(p * seg) ? c.fg : c.bg === PAL.ink ? PAL.dim : 'rgba(0,0,0,.25)');
  txt(`${fmtTime(src?.position || 0)} / ${fmtTime(d)}`, 8, 212, 8, c.fg, 'left', false);
  txt(`TRK ${S.sel + 1}/${TRACKS.length}`, W - 8, 212, 8, c.fg, 'right', false);
  txt('< > TRACK  A PAUSE  B MENU', 160, 228, 8, c.fg, 'center', false);

  if (S.paused) {
    rect(100, 100, 120, 36, PAL.ink); frame(100, 100, 120, 36, PAL.paper, 2);
    if (blink(time)) txt('PAUSED', 160, 112, 16, PAL.paper, 'center', false);
  }
}

function screenGame(time) {
  rect(0, 0, W, H, PAL.bg);
  g.globalAlpha = 0.5; drawStars(time); g.globalAlpha = 1;
  IMPL[S.game.id].draw(S.game.G, time);
  txt('B BACK', 8, 228, 8, PAL.dim);
  nowLine(228);
}

// ── Ciclo ─────────────────────────────────────────────────────
let last = performance.now(), time = 0, energy = 0;
// Quanto "spinge" il basso del brano che suona (0..1): la sala 3D ci accende le luci.
export const getEnergy = () => energy;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.1, (now - last) / 1000); last = now; time += dt;

  if (S.src && S.src.analyser && S.freq && S.src.playing) {
    S.src.analyser.getByteFrequencyData(S.freq);
    let e = 0; for (let i = 1; i < 9; i++) e += S.freq[i];
    e /= 8 * 255;
    energy += (e - energy) * (e > energy ? 0.5 : 0.08);
  } else energy *= 0.92;

  // a fine brano si passa al successivo (senza buttarti fuori da un gioco)
  if (S.src && !S.paused && !S.videoLoading && !S.src.playing && now - S.startedAt > 1500) playTrack(S.mode === 'game' ? randomAudio(S.sel) : S.sel + 1, S.mode !== 'play');

  if (S.mode === 'game' && S.game) IMPL[S.game.id].update(S.game.G, dt);

  const vf0 = $('vfull');
  const covered = vf0?.classList.contains('on') && !vf0.classList.contains('loading'); // sotto il video a tutto schermo non serve disegnare
  if (covered) { /* niente */ } else if (S.mode === 'play') screenPlay(time);
  else if (S.mode === 'game' && S.game) screenGame(time);
  else {
    rect(0, 0, W, H, PAL.bg);
    drawStars(time);
    if (S.mode === 'attract') screenAttract(time);
    else if (S.mode === 'ready') screenReady(time);
    else if (S.mode === 'home') screenHome(time);
    else if (S.mode === 'options') screenOptions(time);
    else screenSelect(time);
  }
  const vf = $('vfull');
  if (S.src && vf && vf.classList.contains('on')) {
    const d = S.src.duration || 0;
    $('vFill').style.width = d ? `${clamp(S.src.position / d, 0, 1) * 100}%` : '0%';
    $('vTime').textContent = `${fmtTime(S.src.position || 0)} / ${fmtTime(d)}`;
    $('vPlay').textContent = S.paused ? '▶' : '❚❚';
  }
  if (S.flash > 0) { g.globalAlpha = Math.min(1, S.flash * 2); rect(0, 0, W, H, PAL.paper); g.globalAlpha = 1; S.flash -= dt; }
}

syncCoinUI();
announce(t('arc.sr.insert'));
// Il font a pixel deve essere pronto prima del primo disegno, altrimenti i testi appaiono in un monospace qualunque.
Promise.all([8, 16, 24, 40, 64].map(s => document.fonts.load(`${s}px "Press Start 2P"`))).catch(() => {}).then(() => requestAnimationFrame(loop));
