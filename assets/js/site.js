import { applyI18n, setLang, getLang, onLang } from './i18n.js';

const LINKS = [
  ['mostra', 'mostra.html'],
  ['portfolio', 'portfolio.html'],
  ['dado', 'dado.html'],
  ['hifi', 'hifi.html'],
];

// Intestazione comune a tutte le pagine.
export function initSite(current) {
  const h = document.querySelector('.site-header');
  h.innerHTML = `
    <a class="brand" href="index.html"${current === 'home' ? ' aria-current="page"' : ''}>Emanuele<br>Moscatelli</a>
    <nav class="site-nav" aria-label="Menu">
      ${LINKS.map(([k, href], i) => `<a href="${href}"${k === current ? ' aria-current="page"' : ''}><span>0${i + 1}</span><b data-i18n="nav.${k}"></b></a>`).join('')}
    </nav>
    <div class="lang" role="group" aria-label="Lingua / Language">
      <button type="button" data-lang="it">IT</button><span aria-hidden="true">/</span><button type="button" data-lang="en">EN</button>
    </div>`;
  const btns = h.querySelectorAll('[data-lang]');
  btns.forEach(b => b.addEventListener('click', () => setLang(b.dataset.lang)));
  const sync = () => btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === getLang())));
  onLang(sync);
  sync();
  applyI18n();
}
