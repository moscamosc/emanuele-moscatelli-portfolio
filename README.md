# Emanuele Moscatelli — portfolio sound design

Sito statico (HTML, CSS, JavaScript). Niente build, niente dipendenze da installare, niente funzioni server:
su Netlify non consuma crediti oltre al normale hosting statico.

## Pagine

| Pagina | Cosa fa |
|---|---|
| `index.html` | Home tipografica, accesso alle quattro esperienze, chi sono e contatti |
| `mostra.html` | Arcade 3D: una sala giochi con un cabinato 8 bit al centro. Inserisci la moneta, premi PLAY, scegli un brano o un giochino musicale (Beat Tap, Note Catch, Echo) da giocare mentre il disco suona. Dopo PLAY c'è un menu verticale (I miei lavori, Giochi, Opzioni, Salva ed esci). I video si aprono a tutto schermo in qualità piena. Comandi: clic sui tasti del cabinato o della barra, frecce, Invio, Esc, C. Compaiono solo i lavori con un media vero. |
| `portfolio.html` | Tutti i lavori in griglia, filtri, player dentro la pagina |
| `dado.html` | Tiri il dado ed esce un lavoro a caso, che parte subito |
| `hifi.html` | Libreria di vinili e DVD da trascinare su giradischi e lettore, con VU meter |

Tutto è in italiano e inglese (pulsante IT / EN in alto; si ricorda la scelta).

## Cambiare i lavori

Un solo file: `assets/js/data.js`. Ogni lavoro ha titolo, cliente, anno, ruolo, descrizione e `media`.
Un lavoro senza `media` (audio o video) resta nascosto in tutto il sito, così si vedono solo cose finite; per rivedere i segnaposto metti `SHOW_PLACEHOLDERS = true` in data.js.
Esempi e istruzioni sono in cima al file.

I testi dell'interfaccia stanno in `assets/js/i18n.js`.

## Palette

| Nome | Colore | Uso |
|---|---|---|
| Carta | `#EEE9DF` | fondo |
| Inchiostro | `#151412` | testo, cornici |
| Segnale | `#FF4D1F` | podcast, audio, REC |
| Ocra | `#F0A41C` | accento caldo |
| Cobalto | `#2C46E8` | video |
| Cielo | `#A9B8FF` | accento freddo |

Font: Archivo (variabile, da 62% a 125% di larghezza) per i titoli, IBM Plex Mono per i dati.

## Provare in locale

I moduli JavaScript non funzionano aprendo il file con doppio clic: serve un piccolo server.

    python -m http.server 8080

poi apri http://localhost:8080

## Pubblicare (GitHub + Netlify, gratis)

1. Crea un repository su GitHub e carica questa cartella.
2. Su Netlify: *Add new site → Import an existing project → GitHub*, scegli il repository.
3. Build command: vuoto. Publish directory: `.` (è già scritto in `netlify.toml`).
4. Ogni push su GitHub aggiorna il sito.

Non serve attivare Forms, Functions, Identity o altri servizi Netlify.
