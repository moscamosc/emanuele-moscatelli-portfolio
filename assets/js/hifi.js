// Hi-Fi: libreria di vinili (podcast) e DVD (video) da trascinare negli apparecchi.
import { initSite } from './site.js';
import { WORKS, code, byKind } from './data.js';
import { t, L, onLang } from './i18n.js';
import { getCtx, uiSound, createCrackle } from './audio.js';
import { coverEl, createSource, WorkPlayer, workColors, fmtTime, esc, ICON } from './player.js';

initSite('hifi');

const $ = id => document.getElementById(id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = ms => new Promise(r => setTimeout(r, reduced ? 0 : ms));
const byId = id => WORKS.find(w => w.id === id);

const tt = { el: $('tt'), work: null, src: null, playing: false };
const dvd = { el: $('tv'), work: null, player: null, busy: false };
let bus = null, crackle = null;

function audio() {
  const ac = getCtx();
  if (!bus) {
    bus = ac.createGain(); bus.connect(ac.destination);
    crackle = createCrackle(); crackle.output.connect(bus);
  }
  return ac;
}

// ── Libreria ──────────────────────────────────────────────────
function buildShelf() {
  for (const [kind, ul] of [['podcast', $('records')], ['video', $('dvds')]]) {
    ul.innerHTML = '';
    for (const w of byKind(kind)) {
      const li = document.createElement('li');
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `item item--${kind === 'podcast' ? 'record' : 'dvd'}`;
      b.dataset.id = w.id;
      b.setAttribute('aria-label', `${code(w)} ${L(w.title)} — ${t(kind === 'podcast' ? 'hifi.toTurntable' : 'hifi.toPlayer')}`);
      const art = document.createElement('span');
      art.className = 'item-art';
      if (kind === 'podcast') {
        const disc = document.createElement('span');
        disc.className = 'item-disc';
        disc.style.setProperty('--lbl', workColors(w).bg);
        art.append(disc);
      }
      art.append(coverEl(w));
      b.append(art);
      b.insertAdjacentHTML('beforeend', `<span class="item-code mono">${code(w)}</span><span class="item-title">${esc(L(w.title))}</span>`);
      b.classList.toggle('is-out', tt.work?.id === w.id || dvd.work?.id === w.id);
      bindItem(b, w);
      li.append(b);
      ul.append(li);
    }
  }
  $('nRec').textContent = byKind('podcast').length;
  $('nDvd').textContent = byKind('video').length;
}

const markOut = (w, out) => document.querySelector(`.item[data-id="${w.id}"]`)?.classList.toggle('is-out', out);

// ── Trascinamento ─────────────────────────────────────────────
let drag = null;

function bindItem(btn, w) {
  btn.addEventListener('pointerdown', e => {
    if (e.button !== 0) return;
    drag = { btn, w, x0: e.clientX, y0: e.clientY, id: e.pointerId, active: false };
  });
  btn.addEventListener('click', () => {
    if (btn.dataset.dragged) return;
    sendTo(w, btn.querySelector('.item-art'));
  });
}

addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (!drag.active) {
    if (Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 8) return;
    startDrag();
  }
  const g = drag.ghost;
  g.style.left = `${e.clientX - drag.ox}px`;
  g.style.top = `${e.clientY - drag.oy}px`;
  const deck = deckAt(e.clientX, e.clientY);
  document.querySelectorAll('.deck').forEach(d => d.classList.toggle('is-over', d === deck));
});

addEventListener('pointerup', e => {
  if (!drag || e.pointerId !== drag.id) return;
  if (drag.active) endDrag(deckAt(e.clientX, e.clientY));
  drag = null;
});
addEventListener('pointercancel', () => { if (drag?.active) endDrag(null); drag = null; });

function startDrag() {
  const art = drag.btn.querySelector('.item-art');
  const r = art.getBoundingClientRect();
  drag.active = true;
  drag.ox = drag.x0 - r.left; drag.oy = drag.y0 - r.top;
  drag.ghost = art.cloneNode(true);
  drag.ghost.classList.add('ghost');
  Object.assign(drag.ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(drag.ghost);
  document.body.classList.add('is-dragging', `drag-${drag.w.kind}`);
  drag.btn.dataset.dragged = '1';
  audio();
  uiSound('click');
}

function endDrag(deck) {
  const { ghost, w, btn } = drag;
  document.body.classList.remove('is-dragging', 'drag-podcast', 'drag-video');
  document.querySelectorAll('.deck').forEach(d => d.classList.remove('is-over'));
  setTimeout(() => delete btn.dataset.dragged, 60);
  if (deck && deck.dataset.accept === w.kind) {
    flyGhost(ghost, dropTarget(deck), 0.3, () => load(w));
    return;
  }
  if (deck) wrong(deck, w);
  flyGhost(ghost, btn.querySelector('.item-art'), 1, () => {});
}

const deckAt = (x, y) => document.elementFromPoint(x, y)?.closest('.deck') || null;
const dropTarget = deck => (deck === tt.el ? $('platter') : deck.querySelector('.dvd-slot'));

function flyGhost(g, toEl, scale, done) {
  const a = g.getBoundingClientRect(), b = toEl.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const anim = g.animate(
    [{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px, ${dy}px) scale(${scale})`, opacity: scale < 1 ? 0 : 1 }],
    { duration: reduced ? 1 : 420, easing: 'cubic-bezier(.3,.7,.2,1)', fill: 'forwards' },
  );
  anim.onfinish = () => { g.remove(); done(); };
}

function sendTo(w, fromEl) {
  audio();
  const deck = w.kind === 'podcast' ? tt.el : dvd.el;
  const r = fromEl.getBoundingClientRect();
  const g = fromEl.cloneNode(true);
  g.classList.add('ghost');
  Object.assign(g.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
  document.body.append(g);
  uiSound('whoosh');
  flyGhost(g, dropTarget(deck), 0.3, () => load(w));
}

let toastTimer = 0;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

function wrong(deck, w) {
  uiSound('error');
  deck.classList.remove('shake'); void deck.offsetWidth; deck.classList.add('shake');
  toast(t(w.kind === 'podcast' ? 'hifi.wrongRecord' : 'hifi.wrongDvd'));
}

const load = w => (w.kind === 'podcast' ? loadRecord(w) : loadDvd(w));

// ── Giradischi ────────────────────────────────────────────────
async function loadRecord(w) {
  audio();
  if (tt.work?.id === w.id) { if (!tt.playing) ttPlay(); return; }
  if (tt.work) ejectRecord(false);
  tt.work = w;
  markOut(w, true);
  const c = workColors(w);
  const rec = tt.el.querySelector('.tt-record');
  rec.style.setProperty('--lbl-bg', c.bg);
  rec.style.setProperty('--lbl-fg', c.fg);
  $('ttLabel').innerHTML = `<b>${String(w.n).padStart(2, '0')}</b><span>${esc(L(w.title))}</span>`;
  tt.el.classList.add('has-record');
  tt.src = createSource(w, { destination: bus });
  await wait(450);
  if (tt.work === w) ttPlay();
}

function ttPlay() {
  if (!tt.work) return;
  dvd.player?.pause();
  tt.playing = true;
  tt.el.classList.add('is-playing');
  setTimeout(() => { if (!tt.playing) return; uiSound('needle'); crackle.start(); }, reduced ? 0 : 700);
  setTimeout(() => { if (tt.playing) tt.src?.play(); }, reduced ? 0 : 1000);
  syncButtons();
}

function ttPause(sound = true) {
  if (!tt.playing) return;
  tt.playing = false;
  tt.el.classList.remove('is-playing');
  tt.src?.pause();
  crackle?.pause();
  if (sound) uiSound('lift');
  syncButtons();
}

function ejectRecord(sound = true) {
  ttPause(sound);
  tt.src?.stop(); tt.src = null;
  if (tt.work) markOut(tt.work, false);
  tt.work = null;
  tt.el.classList.remove('has-record');
  syncButtons();
}

// ── Lettore DVD ───────────────────────────────────────────────
async function loadDvd(w) {
  audio();
  if (dvd.busy) return;
  if (dvd.work?.id === w.id) { dvd.player?.play(); return; }
  dvd.busy = true;
  ttPause();
  dvd.el.classList.add('tray-open');
  uiSound('tray');
  await wait(600);
  if (dvd.work) { dvd.player?.destroy(); dvd.player = null; markOut(dvd.work, false); $('screen').classList.remove('on'); }
  dvd.work = w;
  markOut(w, true);
  $('disc').style.setProperty('--lbl-bg', workColors(w).bg);
  dvd.el.classList.add('has-disc');
  await wait(450);
  dvd.el.classList.remove('tray-open');
  uiSound('tray');
  await wait(650);
  $('screen').classList.add('on');
  dvd.player = new WorkPlayer(w, $('screen'), { bar: false, autoplay: true, onState: p => { if (p) ttPause(); syncButtons(); } });
  dvd.busy = false;
  syncButtons();
}

async function ejectDvd() {
  if (dvd.busy || !dvd.work) return;
  dvd.busy = true;
  dvd.player?.destroy(); dvd.player = null;
  $('screen').classList.remove('on');
  dvd.el.classList.add('tray-open');
  uiSound('tray');
  await wait(600);
  markOut(dvd.work, false);
  dvd.work = null;
  dvd.el.classList.remove('has-disc');
  await wait(300);
  dvd.el.classList.remove('tray-open');
  dvd.busy = false;
  syncButtons();
}

// ── Comandi ───────────────────────────────────────────────────
function syncButtons() {
  const tb = $('ttToggle'), db = $('dvdToggle');
  tb.disabled = !tt.work; $('ttEject').disabled = !tt.work;
  tb.innerHTML = tt.playing ? ICON.pause : ICON.play;
  tb.setAttribute('aria-label', t(tt.playing ? 'ui.pause' : 'ui.play'));
  const dp = !!dvd.player?.playing;
  db.disabled = !dvd.player; $('dvdEject').disabled = !dvd.work;
  db.innerHTML = dp ? ICON.pause : ICON.play;
  db.setAttribute('aria-label', t(dp ? 'ui.pause' : 'ui.play'));
}

$('ttToggle').addEventListener('click', () => (tt.playing ? ttPause() : ttPlay()));
$('ttEject').addEventListener('click', () => ejectRecord());
$('dvdToggle').addEventListener('click', () => dvd.player?.toggle());
$('dvdEject').addEventListener('click', ejectDvd);
$('ttEject').innerHTML = ICON.eject;
$('dvdEject').innerHTML = ICON.eject;

// ── VU meter e display ────────────────────────────────────────
const vu = [$('vuL'), $('vuR')].map(cv => ({ cv, ctx: cv.getContext('2d'), v: 0 }));
const buf = new Float32Array(1024);

function level(an, half) {
  an.getFloatTimeDomainData(buf);
  let s = 0;
  const n = buf.length / 2, o = half * n;
  for (let i = o; i < o + n; i++) s += buf[i] * buf[i];
  const db = 20 * Math.log10(Math.sqrt(s / n) + 1e-6);
  return Math.max(0, Math.min(1, (db + 38) / 38));
}

function drawVU({ ctx, cv, v }, label) {
  const w = cv.width, h = cv.height;
  ctx.fillStyle = '#EEE9DF'; ctx.fillRect(0, 0, w, h);
  const cx = w / 2, cy = h * 1.02, r = h * 0.82;
  const a0 = -Math.PI * 0.78, a1 = -Math.PI * 0.22;
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#151412';
  ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + (a1 - a0) * 0.72); ctx.stroke();
  ctx.strokeStyle = '#FF4D1F'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(cx, cy, r, a0 + (a1 - a0) * 0.72, a1); ctx.stroke();
  ctx.font = '500 15px "IBM Plex Mono", monospace';
  ctx.fillStyle = '#151412'; ctx.textAlign = 'center';
  [['-20', 0], ['-10', 0.3], ['-5', 0.52], ['0', 0.72], ['+3', 1]].forEach(([s, f]) => {
    const a = a0 + (a1 - a0) * f;
    ctx.fillText(s, cx + Math.cos(a) * (r + 18), cy + Math.sin(a) * (r + 18) + 5);
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); ctx.stroke();
  });
  ctx.font = '900 30px Archivo, sans-serif';
  if ('fontStretch' in ctx) ctx.fontStretch = 'extra-condensed';
  ctx.fillText(`VU ${label}`, cx, h * 0.72);
  const a = a0 + (a1 - a0) * v;
  ctx.strokeStyle = '#151412'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * r * 0.98, cy + Math.sin(a) * r * 0.98); ctx.stroke();
  ctx.fillStyle = '#151412'; ctx.beginPath(); ctx.arc(cx, cy - 2, 10, 0, 7); ctx.fill();
}

function lcdText(work, src, playing) {
  if (!work) return t('hifi.empty');
  const st = playing ? '▶' : '❚❚';
  return `${code(work)} ${st} ${fmtTime(src?.position || 0)}  ${L(work.title).toUpperCase()}`;
}

let lastLcd = ['', ''];
function frame() {
  requestAnimationFrame(frame);
  const an = tt.playing ? tt.src?.analyser : dvd.player?.playing ? dvd.player.src.analyser : null;
  vu.forEach((m, i) => {
    const target = an ? level(an, i) : 0;
    m.v += (target - m.v) * (target > m.v ? 0.35 : 0.08);
    drawVU(m, i ? 'R' : 'L');
  });
  const a = lcdText(tt.work, tt.src, tt.playing);
  const b = lcdText(dvd.work, dvd.player?.src, dvd.player?.playing);
  if (a !== lastLcd[0]) $('ttLcd').textContent = a;
  if (b !== lastLcd[1]) $('dvdLcd').textContent = b;
  lastLcd = [a, b];
}

onLang(() => {
  buildShelf();
  syncButtons();
  if (tt.work) $('ttLabel').querySelector('span').textContent = L(tt.work.title);
});

buildShelf();
syncButtons();
requestAnimationFrame(frame);

// Apertura diretta: hifi.html#p03 porta in vista quel lavoro nella libreria.
const pre = byId(location.hash.slice(1));
if (pre) document.querySelector(`.item[data-id="${pre.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'center' });
