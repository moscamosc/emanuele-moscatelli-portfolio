// Testi dell'interfaccia in italiano e inglese.
const DICT = {
  it: {
    'meta.home': 'Emanuele Moscatelli — Sound designer',
    'meta.mostra': 'Arcade — Emanuele Moscatelli',
    'meta.portfolio': 'Portfolio — Emanuele Moscatelli',
    'meta.dado': 'Il dado — Emanuele Moscatelli',
    'meta.hifi': 'Hi‑Fi — Emanuele Moscatelli',

    'nav.mostra': 'Arcade',
    'nav.portfolio': 'Portfolio',
    'nav.dado': 'Dado',
    'nav.hifi': 'Hi‑Fi',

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
    'home.choose': 'Quattro modi per ascoltare',
    'home.mostraD': 'Un cabinato arcade 8 bit: inserisci la moneta, premi PLAY e scegli quale lavoro ascoltare.',
    'home.portfolioD': 'Tutti i lavori in una pagina, da ascoltare e guardare subito.',
    'home.dadoD': 'Non sai da dove iniziare? Tira il dado: esce un lavoro a caso.',
    'home.hifiD': 'Un impianto hi‑fi: trascina un vinile sul giradischi o un DVD nel lettore.',
    'home.about': 'Chi sono',
    'home.bio': 'Sono un sound designer e un fonico. Ho iniziato studiando musica, poi mi sono appassionato al lato tecnico delle produzioni musicali, fino ad arrivare al sound design vero e proprio. Ho lavorato nel mondo dei podcast, della pubblicità, della televisione e del cinema indipendente. Ogni lavoro è una nuova sfida, che affronto cercando il giusto mix di tecnica e creatività.',
    'home.contact': 'Contatti',

    'mostra.gateKicker': 'Mostra · {n} opere',
    'mostra.gateTitle': 'Entra nella mostra',
    'mostra.gateText': 'Una sala sola, con le opere alle pareti. Fermati davanti a un\'opera: l\'audio parte da solo e si sposta nello spazio con te.',
    'mostra.enter': 'Entra',
    'mostra.headphones': 'Meglio in cuffia',
    'mostra.k.move': 'Muoviti',
    'mostra.k.look': 'Guardati intorno',
    'mostra.k.go': 'Vai a un\'opera',
    'mostra.k.next': 'Opera dopo / prima',
    'mostra.v.move': 'WASD o frecce',
    'mostra.v.moveT': 'Tocca il pavimento',
    'mostra.v.look': 'Trascina',
    'mostra.v.go': 'Clicca l\'opera',
    'mostra.v.goT': 'Tocca l\'opera',
    'mostra.v.next': 'Tasti N / P o i pulsanti in basso',
    'mostra.hall': 'Inizio',
    'mostra.index': 'Indice',
    'mostra.audioOn': 'Audio sì',
    'mostra.audioOff': 'Audio no',
    'mostra.idle': 'Clicca un\'opera o premi Successivo: parte da sola.',
    'mostra.map': 'Mappa: clicca per spostarti',
    'mostra.wallSub': 'Sound designer — mostra di lavori audio',
    'mostra.toHall': 'Atrio',
    'mostra.roomPod': '{n} podcast · audio spaziale',
    'mostra.roomVid': '{n} video · l\'audio è il mio',
    'mostra.noWebgl': 'Questo browser non riesce a mostrare il 3D.',
    'mostra.noWebglLink': 'Apri il portfolio',
    'mostra.help': 'WASD muovi · trascina guarda · clic vai · N/P opere · I indice',

    'arc.help': 'Trascina per guardarti attorno · rotella: avvicinati · clicca i tasti del cabinato o usa la tastiera: frecce, Invio = A, Esc = B, C = moneta. Nel menu ▲▼ scegli, A conferma: i giochini si giocano mentre il brano suona.',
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

    'dado.kicker': 'Un lavoro a caso',
    'dado.title': 'Il dado',
    'dado.intro': 'Non sai da dove iniziare? Tira il dado: esce un lavoro e parte subito.',
    'dado.roll': 'Tira il dado',
    'dado.again': 'Tira ancora',
    'dado.hint': 'Oppure premi la barra spaziatrice',
    'dado.result': 'È uscito',
    'dado.face': 'Tira',

    'hifi.kicker': 'Impianto d\'ascolto',
    'hifi.title': 'Hi‑Fi',
    'hifi.intro': 'Prendi un vinile o un DVD dalla libreria e trascinalo nel suo apparecchio. Oppure toccalo: va al posto giusto da solo.',
    'hifi.turntable': 'Giradischi · Podcast',
    'hifi.video': 'Lettore DVD · Video',
    'hifi.records': 'Vinili',
    'hifi.dvds': 'DVD',
    'hifi.library': 'Libreria',
    'hifi.dropRecord': 'Trascina qui un vinile',
    'hifi.noSignal': 'Nessun segnale — inserisci un DVD',
    'hifi.eject': 'Espelli',
    'hifi.wrongRecord': 'I vinili vanno sul giradischi',
    'hifi.wrongDvd': 'I DVD vanno nel lettore',
    'hifi.empty': '— vuoto —',
    'hifi.toTurntable': 'metti sul giradischi',
    'hifi.toPlayer': 'inserisci nel lettore',
  },
  en: {
    'meta.home': 'Emanuele Moscatelli — Sound designer',
    'meta.mostra': 'Arcade — Emanuele Moscatelli',
    'meta.portfolio': 'Portfolio — Emanuele Moscatelli',
    'meta.dado': 'The dice — Emanuele Moscatelli',
    'meta.hifi': 'Hi‑Fi — Emanuele Moscatelli',

    'nav.mostra': 'Arcade',
    'nav.portfolio': 'Portfolio',
    'nav.dado': 'Dice',
    'nav.hifi': 'Hi‑Fi',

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
    'home.choose': 'Four ways to listen',
    'home.mostraD': 'An 8-bit arcade cabinet: insert a coin, hit PLAY and pick a work to listen to.',
    'home.portfolioD': 'Every work on one page, ready to hear and watch.',
    'home.dadoD': 'Not sure where to start? Roll the dice and get a random work.',
    'home.hifiD': 'A hi‑fi system: drag a record onto the turntable or a DVD into the player.',
    'home.about': 'About',
    'home.bio': 'I\'m a sound designer and studio engineer. I started out studying music, then got hooked on the technical side of music production, and eventually on sound design itself. I\'ve worked in podcasts, advertising, television and independent film. Every project is a new challenge, which I take on with the right mix of technique and creativity.',
    'home.contact': 'Contact',

    'mostra.gateKicker': 'Exhibition · {n} works',
    'mostra.gateTitle': 'Enter the exhibition',
    'mostra.gateText': 'One room, with the works on the walls. Stop in front of a work: the sound starts by itself and moves around you in space.',
    'mostra.enter': 'Enter',
    'mostra.headphones': 'Best with headphones',
    'mostra.k.move': 'Move',
    'mostra.k.look': 'Look around',
    'mostra.k.go': 'Go to a work',
    'mostra.k.next': 'Next / previous work',
    'mostra.v.move': 'WASD or arrow keys',
    'mostra.v.moveT': 'Tap the floor',
    'mostra.v.look': 'Drag',
    'mostra.v.go': 'Click the work',
    'mostra.v.goT': 'Tap the work',
    'mostra.v.next': 'N / P keys or the buttons below',
    'mostra.hall': 'Start',
    'mostra.index': 'Index',
    'mostra.audioOn': 'Sound on',
    'mostra.audioOff': 'Sound off',
    'mostra.idle': 'Click a work or press Next: it plays by itself.',
    'mostra.map': 'Map: click to move',
    'mostra.wallSub': 'Sound designer — an exhibition of audio work',
    'mostra.toHall': 'Hall',
    'mostra.roomPod': '{n} podcasts · spatial audio',
    'mostra.roomVid': '{n} videos · the sound is mine',
    'mostra.noWebgl': 'This browser can\'t display 3D.',
    'mostra.noWebglLink': 'Open the portfolio',
    'mostra.help': 'WASD move · drag look · click go · N/P works · I index',

    'arc.help': 'Drag to look around · wheel to zoom · click the cabinet buttons or use the keyboard: arrows, Enter = A, Esc = B, C = coin. In the menu, ▲▼ to pick, A to confirm: play the mini-games while the track keeps playing.',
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

    'dado.kicker': 'A random work',
    'dado.title': 'The dice',
    'dado.intro': 'Not sure where to start? Roll the dice: a work comes up and plays right away.',
    'dado.roll': 'Roll the dice',
    'dado.again': 'Roll again',
    'dado.hint': 'Or press the space bar',
    'dado.result': 'You rolled',
    'dado.face': 'Roll',

    'hifi.kicker': 'Listening room',
    'hifi.title': 'Hi‑Fi',
    'hifi.intro': 'Take a record or a DVD from the library and drag it into its machine. Or just tap it: it goes to the right place by itself.',
    'hifi.turntable': 'Turntable · Podcast',
    'hifi.video': 'DVD player · Video',
    'hifi.records': 'Records',
    'hifi.dvds': 'DVDs',
    'hifi.library': 'Library',
    'hifi.dropRecord': 'Drop a record here',
    'hifi.noSignal': 'No signal — insert a DVD',
    'hifi.eject': 'Eject',
    'hifi.wrongRecord': 'Records go on the turntable',
    'hifi.wrongDvd': 'DVDs go in the player',
    'hifi.empty': '— empty —',
    'hifi.toTurntable': 'put on the turntable',
    'hifi.toPlayer': 'insert into the player',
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
