// Testi dell'interfaccia in italiano e inglese.
const DICT = {
  it: {
    'meta.home': 'Emanuele Moscatelli Portfolio',
    'meta.portfolio': 'Portfolio — Emanuele Moscatelli',

    'nav.mostra': 'Arcade',
    'nav.portfolio': 'Portfolio',
    'nav.works': 'Lavori', 'nav.toClassic': 'Passa al portfolio classico', 'nav.toArcade': 'Passa all\'arcade',

    'kind.podcast': 'Podcast',
    'kind.video': 'Video',
    'role.sound-design': 'Sound design',
    'role.engineer': 'Fonico di studio',
    'role.sd-mix': 'Sound design & mix',
    'role.music-sd': 'Musica & sound design',
    'format.podcast': 'Podcast',
    'format.showreel': 'Showreel',
    'format.spot': 'Spot',
    'format.short': 'Cortometraggio',
    'format.doc': 'Documentario',
    'format.series': 'Serie TV',
    'format.branded': 'Branded content',
    'format.music-video': 'Videoclip',
    'format.trailer': 'Trailer',

    'ui.play': 'Riproduci',
    'ui.pause': 'Pausa',
    'ui.close': 'Chiudi',
    'ui.prev': 'Precedente',
    'ui.next': 'Successivo',
    'ui.placeholder': 'Segnaposto',
    'ui.all': 'Tutti',
    'ui.works': 'lavori',
    'ui.client': 'Cliente',
    'ui.year': 'Anno',
    'ui.role': 'Ruolo',
    'ui.format': 'Formato',
    'ui.listenFull': 'Opera completa',
    'ui.placeholderNote': 'Audio segnaposto generato dal browser: il lavoro vero arriva presto.',

    'home.kicker': 'Sound designer & fonico',
    'home.lede': 'Podcast, pubblicità, televisione e cinema indipendente. Il mio lavoro è quello che senti.',
    'home.about': 'Chi sono',
    'home.bio': 'Sono un sound designer e un fonico. Ho iniziato studiando musica, poi mi sono appassionato al lato tecnico delle produzioni musicali, fino ad arrivare al sound design vero e proprio. Ho lavorato nel mondo dei podcast, della pubblicità, della televisione e del cinema indipendente. Ogni lavoro è una nuova sfida, che affronto cercando il giusto mix di tecnica e creatività.',
    'home.contact': 'Contatti',


    'arc.help': 'Trascina per guardarti attorno · rotella: avvicinati · clicca i tasti del cabinato o usa la tastiera: frecce, Z o A (o Invio) = tasto A, X o B (o Esc) = tasto B, C = moneta. Nel menu ▲▼ scegli, A conferma: nei giochini suona un lavoro a caso.',
    'arc.view': 'Cambia inquadratura',
    'arc.coin': 'Inserisci moneta', 'arc.play': 'Play', 'arc.a': 'Tasto A', 'arc.b': 'Tasto B',
    'arc.up': 'Su', 'arc.down': 'Giù', 'arc.left': 'Sinistra', 'arc.right': 'Destra',
    'arc.toChoose': 'PER SCEGLIERE',
    'arc.my': 'I MIEI', 'arc.works': 'LAVORI', 'arc.games': 'GIOCHI', 'arc.choose': 'SCEGLI',
    'arc.sr.home': 'Menu: lavori, giochi, opzioni, salva ed esci',
    'arc.menu.works': 'I MIEI LAVORI', 'arc.menu.games': 'GIOCHI', 'arc.menu.options': 'OPZIONI', 'arc.menu.exit': 'SALVA ED ESCI',
    'arc.opt.music': 'MUSICA', 'arc.opt.sfx': 'EFFETTI', 'arc.opt.lang': 'LINGUA', 'arc.opt.back': 'INDIETRO', 'arc.on': 'SI', 'arc.off': 'NO',
    'arc.saved': 'Salvato. Inserisci la moneta per ricominciare.',
    'arc.sr.insert': 'Inserisci la moneta per cominciare.', 'arc.sr.ready': 'Moneta inserita. Premi Play.',
    'arc.sr.select': 'Scegli un lavoro', 'arc.sr.playing': 'In ascolto',


  },
  en: {
    'meta.home': 'Emanuele Moscatelli Portfolio',
    'meta.portfolio': 'Portfolio — Emanuele Moscatelli',

    'nav.mostra': 'Arcade',
    'nav.portfolio': 'Portfolio',
    'nav.works': 'Works', 'nav.toClassic': 'Switch to the classic portfolio', 'nav.toArcade': 'Switch to the arcade',

    'kind.podcast': 'Podcast',
    'kind.video': 'Video',
    'role.sound-design': 'Sound design',
    'role.engineer': 'Studio engineer',
    'role.sd-mix': 'Sound design & mix',
    'role.music-sd': 'Music & sound design',
    'format.podcast': 'Podcast',
    'format.showreel': 'Showreel',
    'format.spot': 'Commercial',
    'format.short': 'Short film',
    'format.doc': 'Documentary',
    'format.series': 'TV series',
    'format.branded': 'Branded content',
    'format.music-video': 'Music video',
    'format.trailer': 'Trailer',

    'ui.play': 'Play',
    'ui.pause': 'Pause',
    'ui.close': 'Close',
    'ui.prev': 'Previous',
    'ui.next': 'Next',
    'ui.placeholder': 'Placeholder',
    'ui.all': 'All',
    'ui.works': 'works',
    'ui.client': 'Client',
    'ui.year': 'Year',
    'ui.role': 'Role',
    'ui.format': 'Format',
    'ui.listenFull': 'Full work',
    'ui.placeholderNote': 'Placeholder audio generated in the browser: the real work is coming soon.',

    'home.kicker': 'Sound designer & studio engineer',
    'home.lede': 'Podcasts, advertising, television and independent film. My work is what you hear.',
    'home.about': 'About',
    'home.bio': 'I\'m a sound designer and studio engineer. I started out studying music, then got hooked on the technical side of music production, and eventually on sound design itself. I\'ve worked in podcasts, advertising, television and independent film. Every project is a new challenge, which I take on with the right mix of technique and creativity.',
    'home.contact': 'Contact',


    'arc.help': 'Drag to look around · wheel to zoom · click the cabinet buttons or use the keyboard: arrows, Z or A (or Enter) = A button, X or B (or Esc) = B button, C = coin. In the menu, ▲▼ to pick, A to confirm: a random work plays during the mini-games.',
    'arc.view': 'Change view',
    'arc.coin': 'Insert coin', 'arc.play': 'Play', 'arc.a': 'A button', 'arc.b': 'B button',
    'arc.up': 'Up', 'arc.down': 'Down', 'arc.left': 'Left', 'arc.right': 'Right',
    'arc.toChoose': 'TO CHOOSE',
    'arc.my': 'MY', 'arc.works': 'WORKS', 'arc.games': 'GAMES', 'arc.choose': 'CHOOSE',
    'arc.sr.home': 'Menu: works, games, options, save and exit',
    'arc.menu.works': 'MY WORKS', 'arc.menu.games': 'GAMES', 'arc.menu.options': 'OPTIONS', 'arc.menu.exit': 'SAVE & EXIT',
    'arc.opt.music': 'MUSIC', 'arc.opt.sfx': 'SFX', 'arc.opt.lang': 'LANGUAGE', 'arc.opt.back': 'BACK', 'arc.on': 'ON', 'arc.off': 'OFF',
    'arc.saved': 'Saved. Insert a coin to start again.',
    'arc.sr.insert': 'Insert a coin to start.', 'arc.sr.ready': 'Coin inserted. Press Play.',
    'arc.sr.select': 'Choose a work', 'arc.sr.playing': 'Now playing',


  },
};

const STORE = 'em-lang';
const subs = new Set();
let lang = detect();

function detect() {
  const q = new URLSearchParams(location.search).get('lang');
  if (q === 'it' || q === 'en') return q;
  try { const s = localStorage.getItem(STORE); if (s === 'it' || s === 'en') return s; } catch {}
  return (navigator.language || 'it').toLowerCase().startsWith('it') ? 'it' : 'en';
}

export const getLang = () => lang;

export function setLang(l) {
  if (l === lang) return;
  lang = l;
  try { localStorage.setItem(STORE, l); } catch {}
  applyI18n();
  subs.forEach(f => f(l));
}

export const onLang = f => subs.add(f);

export function t(key, vars) {
  let s = DICT[lang][key] ?? DICT.it[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, v);
  return s;
}

// Campo bilingue { it, en } oppure stringa semplice.
export function L(v) {
  if (v == null) return '';
  return typeof v === 'string' ? v : (v[lang] ?? v.it ?? '');
}

export function applyI18n(root = document) {
  document.documentElement.lang = lang;
  root.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll('[data-i18n-aria]').forEach(e => e.setAttribute('aria-label', t(e.dataset.i18nAria)));
}
