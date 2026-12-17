import { initSite } from './site.js';
import { SITE, WORKS, code, byKind } from './data.js';
import { t, L, onLang } from './i18n.js';
import { coverEl, WorkPlayer, roleLabel, formatLabel, kindLabel, esc, ICON } from './player.js';

initSite('classic');

const wave = document.querySelector('.hero-wave');
for (let i = 0; i < 56; i++) {
  const b = document.createElement('i');
  b.style.setProperty('--h', `${20 + Math.random() * 80}%`);
  b.style.setProperty('--d', `${(-Math.random() * 1.6).toFixed(2)}s`);
  wave.append(b);
}

document.getElementById('contacts').innerHTML = [
  [`mailto:${SITE.email}`, SITE.email],
  [`tel:${SITE.phone.replace(/\s/g, '')}`, SITE.phone],
  [SITE.instagram, 'Instagram'],
  [SITE.linkedin, 'LinkedIn'],
].map(([href, label]) => `<li><a href="${href}"${href.startsWith('http') ? ' target="_blank" rel="noopener"' : ''}>${label}</a></li>`).join('');

document.getElementById('year').textContent = new Date().getFullYear();

const grid = document.getElementById('grid');
const filtersEl = document.getElementById('filters');
const countEl = document.getElementById('count');

const params = new URLSearchParams(location.search);
let filter = ['podcast', 'video'].includes(params.get('f')) ? params.get('f') : 'all';
let openId = null;
let player = null;

function renderFilters() {
  filtersEl.innerHTML = ['all', 'podcast', 'video'].map(k =>
    `<button type="button" data-f="${k}" aria-pressed="${k === filter}">${k === 'all' ? t('ui.all') : t('kind.' + k)}<sup>${byKind(k).length}</sup></button>`).join('');
  countEl.textContent = `${byKind(filter).length} ${t('ui.works')}`;
}

filtersEl.addEventListener('click', e => {
  const b = e.target.closest('[data-f]');
  if (!b) return;
  filter = b.dataset.f;
  if (openId && !byKind(filter).some(w => w.id === openId)) close();
  render();
});

function cardHTML(w) {
  return `
    <button type="button" class="card-hit" aria-label="${esc(`${code(w)} ${L(w.title)} — ${t('ui.play')}`)}">
      <span class="card-art"><span class="card-play mono">${ICON.play}${t('ui.play')}</span></span>
      <span class="card-meta">
        <span class="mono">${code(w)} · ${esc(formatLabel(w))}</span>
        <span class="card-title">${esc(L(w.title))}</span>
        <span class="mono">${esc(roleLabel(w))} · ${w.year}</span>
      </span>
    </button>`;
}

function render() {
  renderFilters();
  const keep = player?.root;
  grid.innerHTML = '';
  for (const w of byKind(filter)) {
    const li = document.createElement('li');
    li.className = 'card';
    li.dataset.id = w.id;
    li.innerHTML = cardHTML(w);
    li.querySelector('.card-art').prepend(coverEl(w));
    li.querySelector('.card-hit').addEventListener('click', () => open(w.id));
    grid.append(li);
    if (w.id === openId) fillDetail(li, w, keep);
  }
}

function fillDetail(li, w, keepRoot) {
  const list = byKind(filter);
  const i = list.findIndex(x => x.id === w.id);
  li.classList.add('is-open');
  const d = document.createElement('div');
  d.className = 'card-detail';
  d.style.setProperty('--c-ac', w.kind === 'video' ? 'var(--sky)' : 'var(--signal)');
  d.innerHTML = `
    <div class="cd-player"></div>
    <div class="cd-info">
      <div class="cd-top">
        <span class="mono">${code(w)} · ${esc(kindLabel(w))}</span>
        <button type="button" class="cd-close">${t('ui.close')} ✕</button>
      </div>
      <h2 class="display cd-title" tabindex="-1">${esc(L(w.title))}</h2>
      <dl class="cd-dl mono">
        ${L(w.client) ? `<dt>${t('ui.client')}</dt><dd>${esc(L(w.client))}</dd>` : ''}
        <dt>${t('ui.role')}</dt><dd>${esc(roleLabel(w))}</dd>
        <dt>${t('ui.format')}</dt><dd>${esc(formatLabel(w))}</dd>
        <dt>${t('ui.year')}</dt><dd>${w.year}</dd>
      </dl>
      <p class="cd-desc">${esc(L(w.desc))}</p>
      <div class="cd-nav">
        <button type="button" data-go="-1">← ${t('ui.prev')}</button>
        <button type="button" data-go="1">${t('ui.next')} →</button>
        ${w.link ? `<a href="${esc(w.link)}" target="_blank" rel="noopener">${t('ui.listenFull')} ↗</a>` : ''}
      </div>
    </div>`;
  li.append(d);
  const mount = d.querySelector('.cd-player');
  if (keepRoot && player?.work.id === w.id) mount.append(keepRoot);
  else player = new WorkPlayer(w, mount, { autoplay: true });
  d.querySelector('.cd-close').addEventListener('click', close);
  d.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
    const n = list[(i + Number(b.dataset.go) + list.length) % list.length];
    open(n.id);
  }));
}

function open(id) {
  if (openId === id) return;
  player?.destroy();
  player = null;
  openId = id;
  history.replaceState(null, '', `#${id}`);
  render();
  const li = grid.querySelector(`[data-id="${id}"]`);
  li.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  li.querySelector('.cd-title').focus({ preventScroll: true });
}

function close() {
  const id = openId;
  player?.destroy();
  player = null;
  openId = null;
  history.replaceState(null, '', location.pathname + location.search);
  render();
  grid.querySelector(`[data-id="${id}"] .card-hit`)?.focus();
}

document.addEventListener('keydown', e => { if (e.key === 'Escape' && openId) close(); });
onLang(render);

const fromHash = location.hash.slice(1);
if (WORKS.some(w => w.id === fromHash)) {
  openId = fromHash;
  render();
} else render();
