// ─────────────────────────────────────────────────────────────
//  LAVORI — arcade e portfolio classico leggono da qui.
// ─────────────────────────────────────────────────────────────
//
//  Per sostituire un segnaposto, sovrascrivi i campi dopo P(...) o V(...):
//
//    { ...P(1, 'sound-design', 2024),
//      title:  { it: 'Crac', en: 'Crac' },
//      client: 'Audible',
//      desc:   { it: '...', en: '...' },
//      media:  { audio: 'media/audio/p01.mp3' },
//      link:   'https://open.spotify.com/show/...' },
//
//  media (lascia {} per il segnaposto generato dal browser):
//    { audio: 'media/audio/p01.mp3' }   estratto audio — consigliato per i podcast
//    { youtube: 'ID_DEL_VIDEO' }         video su YouTube (anche "non in elenco")
//    { vimeo: '123456789' }              video su Vimeo
//    { video: 'media/video/v01.mp4' }    file video (solo se leggero, < 20 MB)
//
//  role:   'sound-design' | 'engineer' | 'sd-mix' | 'music-sd'
//  format: 'podcast' | 'showreel' | 'spot' | 'short' | 'doc' | 'series' | 'branded' | 'music-video' | 'trailer'
//  link:   pagina esterna facoltativa per l'opera completa (Spotify, Audible…)

export const SITE = {
  name: 'Emanuele Moscatelli',
  email: 'emanuele.moscatelli8@gmail.com',
  phone: '+39 366 531 0334',
  instagram: 'https://www.instagram.com/mowsca/',
  linkedin: 'https://www.linkedin.com/in/emanuele-moscatelli-9990381bb/',
};

const DESC_P = {
  it: 'Descrizione segnaposto: formato, numero di episodi, cosa hai curato (montaggio, sound design, mix, master).',
  en: 'Placeholder description: format, number of episodes, what you handled (editing, sound design, mix, master).',
};
const DESC_V = {
  it: 'Descrizione segnaposto: il progetto, la regia, cosa hai fatto sull\'audio (presa diretta, foley, sound design, mix).',
  en: 'Placeholder description: the project, the director, what you did on the audio (production sound, foley, sound design, mix).',
};

const P = (n, role, year) => ({
  id: `p${String(n).padStart(2, '0')}`, kind: 'podcast', n, format: 'podcast', role, year,
  title: { it: `Titolo podcast ${String(n).padStart(2, '0')}`, en: `Podcast title ${String(n).padStart(2, '0')}` },
  client: 'Chora Media',
  desc: DESC_P, media: {}, link: '',
});

// Trailer di un podcast con il suo estratto audio in media/audio/.
const T = (n, title, file) => ({
  ...P(n, 'sound-design', 2026), format: 'trailer',
  title, desc: '', media: { audio: `media/audio/${file}.mp3` },
});

const V = (n, format, role, year) => ({
  id: `v${String(n).padStart(2, '0')}`, kind: 'video', n, format, role, year,
  title: { it: `Titolo video ${String(n).padStart(2, '0')}`, en: `Video title ${String(n).padStart(2, '0')}` },
  client: { it: 'Nome cliente', en: 'Client name' },
  desc: DESC_V, media: {}, link: '',
});

const ALL_WORKS = [
  // drive: id del file nella cartella Drive "CARTELLA PORTFOLIO"; serve all'aggiornamento automatico per sapere cosa è già online.
  // Podcast veri: trailer dalla cartella Drive "CARTELLA PORTFOLIO".
  // DA COMPLETARE: desc, link; anno e ruolo sono da verificare.
  { ...T(1, 'Orso', 'orso'), drive: '1xUx6cc34sW8mY2ULT6DolVOtOMIx-FNR' },
  { ...T(2, 'A fari spenti', 'a-fari-spenti'), drive: '1cYM928RtUpTQENNHVd4uCB6TNT3B155Z' },
  { ...T(3, 'Lindbergh Baby', 'lindbergh-baby'), drive: '16m4pyRprae1duuuwleEMx2fC9rzgGyE6' },
  { ...T(4, 'Le mani sulla città', 'le-mani-sulla-citta'), drive: '1JqYaPFJX_U66Zi3bmcrt5gzEp-vXlKT8' },
  { ...T(5, 'Una per tutte', 'una-per-tutte'), drive: '1UF1z4t9dZrTuxlEmerf3JkZjVJrXIA4_' },

  // Lavori aggiunti in automatico dalla cartella Drive (tools/drive/aggiungi.py): non togliere la riga qui sotto.
  // AUTO-DRIVE

  // Podcast segnaposto — i ruoli seguono l'ordine del vecchio sito Wix
  P(6, 'sound-design', 2024),
  P(7, 'sound-design', 2023),
  P(8, 'sound-design', 2023),
  P(9, 'sound-design', 2023),
  P(10, 'sound-design', 2023),
  P(11, 'sound-design', 2022),
  P(12, 'engineer', 2022),
  P(13, 'engineer', 2022),
  P(14, 'engineer', 2022),
  P(15, 'sound-design', 2021),
  P(16, 'sound-design', 2021),

  // Video
  { ...V(2, 'showreel', 'music-sd', 2024), title: { it: 'CACTUS Showreel', en: 'CACTUS Showreel' }, client: 'CACTUS' },
  // Video vero: PALMIERO_MIDDLE EAST_B_v1 (30 s, convertito in media/video/). DA COMPLETARE: cliente, formato, ruolo, anno, descrizione.
  { ...V(1, 'spot', 'sd-mix', 2026), title: { it: 'Palmiero Middle East', en: 'Palmiero Middle East' }, client: '', desc: '', media: { video: 'media/video/palmiero-middle-east.mp4' }, drive: '1hjhAyCNFIUJvXgEUa9DjiD6URBF_V9Ej' },
  V(3, 'short', 'sd-mix', 2024),
  V(4, 'doc', 'sd-mix', 2023),
  V(5, 'branded', 'sound-design', 2023),
  V(6, 'series', 'sd-mix', 2023),
  V(7, 'music-video', 'sd-mix', 2022),
  V(8, 'trailer', 'sound-design', 2022),
];

// Un lavoro senza media vero (audio o video) resta nascosto in tutto il sito: si vedono solo cose finite.
// Per rivedere anche i segnaposto metti SHOW_PLACEHOLDERS = true.
const SHOW_PLACEHOLDERS = false;
const hasMedia = w => Object.keys(w.media || {}).length > 0;
export const WORKS = SHOW_PLACEHOLDERS ? ALL_WORKS : ALL_WORKS.filter(hasMedia);

export const code = w => `${w.kind === 'podcast' ? 'P' : 'V'}${String(w.n).padStart(2, '0')}`;
export const byKind = kind => WORKS.filter(w => kind === 'all' || w.kind === kind);
