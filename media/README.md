# Media

Metti qui gli estratti audio dei podcast:

    media/audio/p01.mp3, p02.mp3, …

Poi in `assets/js/data.js` aggiungi al lavoro: `media: { audio: 'media/audio/p01.mp3' }`.

Consigli:
- MP3 128–192 kbps, 30–90 secondi: pesano 0,5–2 MB l'uno.
- I video mettili su YouTube o Vimeo (anche "non in elenco") e usa `media: { youtube: 'ID' }` o `media: { vimeo: 'ID' }`.
  File video pesanti su GitHub/Netlify consumano banda e GitHub rifiuta file sopra i 100 MB.
