import { applyI18n, setLang, getLang, onLang, t } from './i18n.js';

// Icone per passare da una versione all'altra del sito.
const ICONS = {
  grid: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z"/></svg>',
  cabinet: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path fill-rule="evenodd" d="M5 2h14v10l2 3v2h-2v5H5v-5H3v-2l2-3zM8 5v6h8V5zM7 13.5v1.5h3v-1.5zM14 13.5v1.5h1.5v-1.5z"/></svg>',
};

// Intestazione comune: 'arcade' (pagina iniziale) oppure 'classic' (portfolio da scorrere).
export function initSite(current) {
  const arcade = current === 'arcade';
  const sw = arcade ? { href: 'portfolio.html', icon: ICONS.grid, key: 'nav.toClassic', short: 'nav.portfolio' } : { href: './', icon: ICONS.cabinet, key: 'nav.toArcade', short: 'nav.mostra' };
  const h = document.querySelector('.site-header');
  h.innerHTML = `
    <a class="brand" href="${arcade ? './' : 'portfolio.html'}">Emanuele<br>Moscatelli</a>
    ${arcade ? '' : `<nav class="site-nav" aria-label="Menu">
      <a href="#lavori" data-i18n="nav.works"></a><a href="#chi-sono" data-i18n="home.about"></a><a href="#contatti" data-i18n="home.contact"></a>
    </nav>`}
    <div class="header-tools">
      <a class="switch" href="${sw.href}">${sw.icon}<span data-i18n="${sw.short}"></span></a>
      <div class="lang" role="group" aria-label="Lingua / Language">
        <button type="button" data-lang="it">IT</button><span aria-hidden="true">/</span><button type="button" data-lang="en">EN</button>
      </div>
    </div>`;
  const btns = h.querySelectorAll('[data-lang]');
  const link = h.querySelector('.switch');
  btns.forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  const sync = () => {
    btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
    link.title = t(sw.key); link.setAttribute('aria-label', t(sw.key));
  };
  onLang(sync);
  sync();
  applyI18n();
}
