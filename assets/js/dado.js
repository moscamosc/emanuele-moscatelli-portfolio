import { initSite } from './site.js';
import { WORKS, code, byKind } from './data.js';
import { t, L, onLang } from './i18n.js';
import { getCtx, uiSound } from './audio.js';
import { WorkPlayer, workColors, roleLabel, formatLabel, kindLabel, pad2, esc } from './player.js';

initSite('dado');

const $ = id => document.getElementById(id);
const cube = $('cube');
const faces = [...cube.children];
const stage = $('stage');
const result = $('result');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const DUR = reduced ? 200 : 1500;
// Rotazione del cubo che porta ogni faccia davanti: front, back, right, left, top, bottom.
const ORIENT = [[0, 0], [0, 180], [0, -90], [0, 90], [-90, 0], [90, 0]];
const IDLE = [['#EEE9DF', '#151412'], ['#151412', '#EEE9DF'], ['#FF4D1F', '#151412'], ['#2C46E8', '#EEE9DF'], ['#F0A41C', '#151412'], ['#A9B8FF', '#10183F']];

let rx = 0, ry = 0, rolling = false, last = null, player = null, filter = 'all';

function paintIdle() {
  faces.forEach((f, i) => {
    f.style.setProperty('--f-bg', IDLE[i][0]); f.style.setProperty('--f-fg', IDLE[i][1]);
    f.innerHTML = `<span class="fk">${i % 2 ? 'Video' : 'Podcast'}</span><span class="fn">?</span><span class="ft">${t('dado.face')}</span>`;
  });
}

function paintFace(f, w) {
  const c = workColors(w);
  f.style.setProperty('--f-bg', c.bg); f.style.setProperty('--f-fg', c.fg);
  f.innerHTML = `<span class="fk">${code(w)} · ${esc(kindLabel(w))}</span><span class="fn">${pad2(w.n)}</span><span class="ft">${esc(L(w.title))}</span>`;
}

function renderFilters() {
  $('filters').innerHTML = ['all', 'podcast', 'video'].map(k =>
    `<button type="button" data-f="${k}" aria-pressed="${k === filter}">${k === 'all' ? t('ui.all') : t('kind.' + k)}<sup>${byKind(k).length}</sup></button>`).join('');
}
$('filters').addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (b) { filter = b.dataset.f; renderFilters(); }
});

function roll() {
  if (rolling) return;
  getCtx();
  rolling = true;
  player?.destroy(); player = null;

  let pool = byKind(filter).filter(w => w.id !== last?.id);
  if (!pool.length) pool = byKind(filter);
  const w = pool[Math.floor(Math.random() * pool.length)];
  last = w;

  const f = Math.floor(Math.random() * 6);
  faces.forEach((el, i) => paintFace(el, i === f ? w : WORKS[Math.floor(Math.random() * WORKS.length)]));

  const [tx, ty] = ORIENT[f];
  const spins = () => (reduced ? 0 : 2 + Math.floor(Math.random() * 2)) * 360;
  rx = Math.ceil(rx / 360) * 360 + spins() + tx;
  ry = Math.ceil(ry / 360) * 360 + spins() + ty;
  cube.style.transitionDuration = `${DUR}ms`;
  cube.style.transform = `rotateX(${rx}deg) rotateY(${ry}deg)`;
  stage.classList.remove('is-tossing'); void stage.offsetWidth; stage.classList.add('is-tossing');

  uiSound('roll');
  setTimeout(() => uiSound('land'), DUR * 0.55);
  setTimeout(() => { rolling = false; showResult(w); }, DUR);
}

function showResult(w, reuse = false) {
  const keep = reuse && player ? player.root : null;
  result.hidden = false;
  result.innerHTML = `
    <div class="res-info">
      <p class="mono">${t('dado.result')} · ${code(w)} · ${esc(kindLabel(w))}</p>
      <h2 class="display res-title">${esc(L(w.title))}</h2>
      <p class="mono res-meta">${esc([roleLabel(w), formatLabel(w), L(w.client), w.year].filter(Boolean).join(' · '))}</p>
      <p class="res-desc">${esc(L(w.desc))}</p>
      <button type="button" class="cta" id="again">${t('dado.again')} ⚄</button>
    </div>
    <div class="res-player"></div>`;
  const mount = result.querySelector('.res-player');
  if (keep) mount.append(keep);
  else player = new WorkPlayer(w, mount, { autoplay: true });
  $('again').addEventListener('click', () => { stage.scrollIntoView({ behavior: 'smooth' }); roll(); });
  if (!reuse) result.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: innerWidth < 860 ? 'start' : 'nearest' });
}

$('roll').addEventListener('click', roll);
$('die').addEventListener('click', roll);
addEventListener('keydown', e => {
  if (e.code !== 'Space' || e.target.closest('button, a, input')) return;
  e.preventDefault();
  roll();
});

onLang(() => {
  renderFilters();
  if (last && !rolling) showResult(last, true);
  else if (!last) paintIdle();
});

renderFilters();
paintIdle();
