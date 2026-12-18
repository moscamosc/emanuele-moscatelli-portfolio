#!/usr/bin/env python3
"""Aggiunge al portfolio un file della cartella Drive "CARTELLA PORTFOLIO".

Uso, dalla cartella del sito:
  python3 tools/drive/aggiungi.py elenco                       # id Drive già nel sito, uno per riga
  python3 tools/drive/aggiungi.py aggiungi FILE ID "NOME SU DRIVE" DATA_ISO [--dry]

Dal nome del file ricava titolo e formato (es. "ORSO_TRAILER_v 03.mp3" -> "Orso", trailer di podcast),
dalla data l'anno; il ruolo è sempre sound design. Converte il file in media/ e scrive il lavoro in
assets/js/data.js sotto la riga AUTO-DRIVE. Stampa un riassunto in JSON.
"""
import json, re, subprocess, sys, unicodedata
from pathlib import Path

DATA = Path('assets/js/data.js')
AUDIO = {'.mp3', '.wav', '.aif', '.aiff', '.m4a', '.flac', '.ogg'}
VIDEO = {'.mov', '.mp4', '.m4v', '.mkv', '.webm'}
FORMATS = {'TRAILER': 'trailer', 'SPOT': 'spot', 'SHOWREEL': 'showreel', 'REEL': 'showreel', 'DOC': 'doc',
           'DOCUMENTARIO': 'doc', 'CORTO': 'short', 'CORTOMETRAGGIO': 'short', 'VIDEOCLIP': 'music-video',
           'SERIE': 'series', 'BRANDED': 'branded'}

def parse(name):
    stem, ext = Path(name).stem, Path(name).suffix.lower()
    kind = 'video' if ext in VIDEO else 'podcast' if ext in AUDIO else None
    fmt, words, ep = None, [], []
    for tok in [t.strip() for t in stem.split('_') if t.strip()]:
        up = tok.upper()
        if re.fullmatch(r'V\s*\d+', up) or re.fullmatch(r'[A-Z]', up):
            continue                                  # versione ("v 03") o variante ("B")
        if re.fullmatch(r'[SE]\d+', up):
            ep.append(up); continue                   # stagione / episodio
        if up in FORMATS:
            fmt = FORMATS[up]; continue
        words.append(tok)
    words = ' '.join(words).split()
    title = ' '.join(words).lower().capitalize()      # come i titoli già online: "A fari spenti"
    title = ' '.join([title] + ep)
    if kind == 'podcast': fmt = 'trailer' if fmt == 'trailer' else 'podcast'
    elif kind == 'video': fmt = fmt if fmt and fmt != 'trailer' else ('trailer' if fmt else 'spot')
    return kind, fmt, title

def slug(s):
    s = unicodedata.normalize('NFKD', s).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', '-', s).strip('-')

def run(*a): subprocess.run(a, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def convert(src, kind, base):
    if kind == 'podcast':
        out = Path(f'media/audio/{base}.mp3')
        run('ffmpeg', '-y', '-i', src, '-vn', '-map_metadata', '-1', '-ac', '2', '-b:a', '160k', str(out))
        if out.stat().st_size > 9_000_000:            # episodi lunghi: mono 96k
            run('ffmpeg', '-y', '-i', src, '-vn', '-map_metadata', '-1', '-ac', '1', '-b:a', '96k', str(out))
    else:
        out = Path(f'media/video/{base}.mp4')
        for crf in (25, 30):
            run('ffmpeg', '-y', '-i', src, '-map_metadata', '-1', '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast',
                '-crf', str(crf), '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', str(out))
            if out.stat().st_size < 20_000_000: break
    if out.stat().st_size > 40_000_000:
        out.unlink(); sys.exit('file convertito ancora troppo grande per GitHub Pages')
    return out

def main():
    s = DATA.read_text()
    if sys.argv[1] == 'elenco':
        print('\n'.join(re.findall(r"drive: '([^']+)'", s))); return
    _, _, src, fid, name, date, *flags = sys.argv
    if f"drive: '{fid}'" in s: sys.exit('già nel sito')
    kind, fmt, title = parse(name)
    if not kind: sys.exit(f'tipo di file non gestito: {name}')
    year = int(date[:4])
    nums = [int(n) for k, n in re.findall(r"\.\.\.(T|V)\((\d+)", s) if (k == 'T') == (kind == 'podcast')]
    nums += [int(n) for n in re.findall(r"// auto-n:(\d+):" + kind, s)]
    n = max(nums or [0]) + 1
    base = slug(title)
    while Path(f"media/{'audio' if kind == 'podcast' else 'video'}/{base}.{'mp3' if kind == 'podcast' else 'mp4'}").exists(): base += '-2'
    t = json.dumps(title, ensure_ascii=False).replace("'", "\\'")[1:-1]
    if kind == 'podcast':
        line = f"  {{ ...T({n}, '{t}', '{base}'), format: '{fmt}', year: {year}, drive: '{fid}' }}, // auto-n:{n}:podcast"
    else:
        line = (f"  {{ ...V({n}, '{fmt}', 'sound-design', {year}), title: {{ it: '{t}', en: '{t}' }}, client: '', desc: '', "
                f"media: {{ video: 'media/video/{base}.mp4' }}, drive: '{fid}' }}, // auto-n:{n}:video")
    res = {'titolo': title, 'tipo': kind, 'formato': fmt, 'anno': year, 'ruolo': 'sound-design', 'riga': line}
    if '--dry' in flags: print(json.dumps(res, ensure_ascii=False, indent=1)); return
    out = convert(src, kind, base)
    s = s.replace('  // AUTO-DRIVE\n', '  // AUTO-DRIVE\n' + line + '\n', 1)
    DATA.write_text(s)
    res['file'] = str(out); res['mb'] = round(out.stat().st_size / 1e6, 1)
    print(json.dumps(res, ensure_ascii=False, indent=1))

main()
