import { initSite } from './site.js';
import { SITE } from './data.js';

initSite('home');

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
