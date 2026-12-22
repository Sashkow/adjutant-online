#!/usr/bin/env python3
"""kneighbour voice: Ukrainian said by the Ukrainian voice, then turned into the English Adjutant's voice, then her effect.

    kneighbour-voice.py [--k 2] [--out line.wav] [--no-fx] [--play] -- "Він був листоно́шею в Амстерда́мі."

Three steps for each line:
  1. dist-cli/say.js speaks the text with ADJUTANT_RAW_DIR set, which gives the voice before any effect
     (Cyrillic goes to the Ukrainian voice, so the words come out right);
  2. kNN-VC (bshall/knn-vc) replaces each 20 ms of that voice with the k nearest moments of the
     Adjutant's own raw voice, so it sounds like her (k = 2 by default; 1 keeps the most of her, 4 is a little smoother);
  3. dist-cli/kneighbour-fx.js gives it her pitch shaping and effect chain.

Her reference voice is the lines in scripts/kneighbour-voice-reference.txt, spoken raw once and kept in
~/.cache/adjutant-vc/ref-raw (made on first use, or again with --rebuild-reference), with their WavLM
features kept beside them so later runs skip that 40 s step.

Needs `npm run build:cli`, and a Python with torch, torchaudio and numpy (CPU builds are enough):
    python3 -m venv ~/.cache/adjutant-vc/venv
    ~/.cache/adjutant-vc/venv/bin/pip install torch torchaudio numpy --index-url https://download.pytorch.org/whl/cpu
The script reruns itself with that Python when started with another one. The models (about 1.3 GB)
come through torch.hub on the first run. Cost on a 12-core CPU: about 10 s to load, then about 1.3 x the
line's length to convert; the effect takes a fraction of a second.
"""
import argparse, contextlib, fcntl, glob, hashlib, importlib.util, json, os, re, subprocess, sys, tempfile, time, unicodedata, warnings, wave

warnings.filterwarnings('ignore')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(os.environ.get('XDG_CACHE_HOME') or os.path.expanduser('~/.cache'), 'adjutant-vc')
VENV_PY = os.path.join(CACHE, 'venv', 'bin', 'python')
REF_TEXT = os.path.join(ROOT, 'scripts', 'kneighbour-voice-reference.txt')
REF_DIR = os.path.join(CACHE, 'ref-raw')
SAY = os.path.join(ROOT, 'dist-cli', 'say.js')
FX = os.path.join(ROOT, 'dist-cli', 'kneighbour-fx.js')

try:
    import numpy as np, torch, torchaudio.functional as AF
except ImportError:
    if os.path.exists(VENV_PY) and not os.environ.get('KNEIGHBOUR_REEXEC'):
        os.execve(VENV_PY, [VENV_PY, *sys.argv], {**os.environ, 'KNEIGHBOUR_REEXEC': '1'})
    sys.exit(f'kneighbour voice needs torch, torchaudio and numpy; see the setup lines at the top of {__file__}')


def raw(text, out):
    """The line in the voice before any effect, its sentences joined with 0.3 s gaps."""
    with tempfile.TemporaryDirectory() as d:
        env = {**os.environ, 'ADJUTANT_RELAY': 'off', 'ADJUTANT_RAW_DIR': d}
        subprocess.run(['node', SAY, '--no-play', '--plain', '--out', os.path.join(d, 'full.wav'), '--', text],
                       env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        parts, sr = [], 22050
        for f in sorted(glob.glob(f'{d}/raw-*.wav'), key=lambda p: int(p.rsplit('-', 1)[1][:-4])):
            w = wave.open(f); sr = w.getframerate()
            parts += [np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16), np.zeros(int(sr * 0.3), np.int16)]
    if not parts:
        sys.exit(f'say.js wrote no raw voice for: {text}')
    save(out, np.concatenate(parts[:-1]), sr)


def save(path, x, sr):
    w = wave.open(path, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(x.tobytes()); w.close()


def load16(path):
    w = wave.open(path)
    sr, ch = w.getframerate(), w.getnchannels()
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    if ch > 1: x = x.reshape(-1, ch).mean(1)
    return AF.resample(torch.from_numpy(x.copy())[None], sr, 16000)[0]


def reference(knn, rebuild):
    lines = [l.strip() for l in open(REF_TEXT, encoding='utf-8') if l.strip()]
    if rebuild or len(glob.glob(f'{REF_DIR}/*.wav')) != len(lines):
        os.makedirs(REF_DIR, exist_ok=True)
        for f in glob.glob(f'{REF_DIR}/*'): os.remove(f)
        for i, line in enumerate(lines, 1):
            print(f'reference {i}/{len(lines)}', file=sys.stderr, flush=True)
            raw(line, f'{REF_DIR}/{i}.wav')
    files = sorted(glob.glob(f'{REF_DIR}/*.wav'))
    tag = hashlib.sha1(''.join(f'{f}:{os.path.getmtime(f)}' for f in files).encode()).hexdigest()[:12]
    feats = os.path.join(CACHE, f'ref-features-{tag}.pt')
    if os.path.exists(feats):
        return torch.load(feats)
    for old in glob.glob(os.path.join(CACHE, 'ref-features-*.pt')): os.remove(old)
    t = time.time()
    matching = torch.cat([knn.get_features(load16(f)) for f in files], dim=0)
    torch.save(matching, feats)
    print(f'reference features made in {time.time() - t:.0f}s', file=sys.stderr, flush=True)
    return matching

RATE = 22050
CYRILLIC = re.compile(r"[А-ЯҐЄІЇа-яґєії]")
WORD_GAP, COMMA_GAP = 0.06, 0.22


def runs(text):
    """The line cut where it changes language: (ukrainian, text, pause after). Cyrillic words go through the
    conversion, everything else stays in the English voice untouched. Punctuation after a Cyrillic run becomes a pause."""
    out = []
    for token in text.split():
        uk = bool(CYRILLIC.search(token))
        if out and out[-1][0] == uk and not (uk and re.search(r"[,.;:!?]$", out[-1][1])):
            out[-1][1] += ' ' + token
        else:
            out.append([uk, token])
    result = []
    for uk, part in out:
        pause = WORD_GAP
        if uk and re.search(r"[,.;:!?]$", part):
            pause, part = COMMA_GAP, part.rstrip(',.;:!?')
        result.append((uk, part, pause))
    return result


def load(path):
    w = wave.open(path)
    x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768
    return AF.resample(torch.from_numpy(x.copy())[None], w.getframerate(), RATE)[0] if w.getframerate() != RATE else torch.from_numpy(x.copy())


def trim(x, floor=0.02):
    loud = (x.abs() > floor).nonzero()
    return x[max(0, int(loud[0]) - 200):int(loud[-1]) + 400] if len(loud) else x


def level(x, target=0.08):
    """Every piece at the same loudness, so the converted words sit level with the English ones."""
    rms = x.pow(2).mean().sqrt()
    return x * (target / rms) if rms > 0 else x


# --- Ukrainian words met inside English speech (src/node/ukrainian-words.ts) ---------------------------

WORDS = os.path.join(os.environ.get('XDG_CACHE_HOME') or os.path.expanduser('~/.cache'), 'adjutant-voice', 'ukrainian-words')
ACCENT = os.path.join(ROOT, 'scripts', 'ukrainian-accent.py')
ACCENT_LEXICON = os.path.join(CACHE, 'training', 'lexicon.json')
WHISPER_PY = '/opt/ro/whisper/venv/bin/python'
WHISPER_MODEL = 'medium'
ENGLISH_ACTIVE_RMS = 0.13   # src/tts/engines/ukrainian.ts: the loudness the English voice speaks at


def plain(text):
    t = unicodedata.normalize('NFC', unicodedata.normalize('NFD', text).replace('\u0301', '')).lower()
    t = re.sub(r"[’ʼ`]", "'", t)
    t = re.sub(r"[^\w' -]|_", ' ', t)
    return re.sub(r'\s+', ' ', t).strip()


def word_key(text):
    """The same key as wordKey() in src/node/ukrainian-words.ts."""
    return hashlib.sha1(plain(text).encode()).hexdigest()[:16]


def same(x, y):
    """One word heard as another: equal, or the same stem (five letters or more) with a different ending."""
    if x == y: return True
    n = 0
    while n < min(len(x), len(y)) and x[n] == y[n]: n += 1
    return n >= 5 and abs(len(x) - len(y)) <= 3


def understood(meant, heard):
    got = plain(heard).replace("'", '').split()
    return all(any(same(m, g) for g in got) for m in plain(meant).replace("'", '').split())


def accent():
    """The English-voice spelling learned in the training sessions, if that module is there."""
    if not os.path.exists(ACCENT): return None, ''
    spec = importlib.util.spec_from_file_location('ukrainian_accent', ACCENT)
    mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
    stamp = hashlib.sha1(open(ACCENT, 'rb').read() + (open(ACCENT_LEXICON, 'rb').read() if os.path.exists(ACCENT_LEXICON) else b'')).hexdigest()[:12]
    return mod, stamp


def whisper(files):
    """What the recogniser hears in each file, in Ukrainian."""
    if not files or not os.path.exists(WHISPER_PY): return {}
    code = ("import json,sys\nfrom faster_whisper import WhisperModel\n"
            f"m=WhisperModel({WHISPER_MODEL!r},device='cpu',compute_type='int8')\n"
            "print(json.dumps({f:' '.join(s.text.strip() for s in m.transcribe(f,language='uk',beam_size=5)[0]) for f in sys.argv[1:]}))")
    env = {**os.environ, 'HF_HOME': os.environ.get('HF_HOME', '/opt/ro/hf'), 'HF_HUB_OFFLINE': '1'}
    r = subprocess.run([WHISPER_PY, '-I', '-c', code, *files], capture_output=True, text=True, env=env)
    try: return json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: return {}


def write_entry(key, entry):
    tmp = os.path.join(WORDS, f'{key}.json.part')
    json.dump(entry, open(tmp, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    os.replace(tmp, os.path.join(WORDS, f'{key}.json'))


def learn_queue(k, after):
    """Make the better versions of the words the Ukrainian voice had to say inside English."""
    time.sleep(after)   # the line that met the words is still playing
    os.makedirs(WORDS, exist_ok=True)
    lock = open(os.path.join(WORDS, '.lock'), 'w')
    try: fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError: return   # a job is already running, and it reads the queue again before it ends
    knn = matching = None
    while True:
        queue, work = os.path.join(WORDS, 'queue.txt'), os.path.join(WORDS, 'queue.work')
        if os.path.exists(queue):   # added to what an interrupted run left, never over it
            os.replace(queue, queue + '.taken')
            with open(work, 'a', encoding='utf-8') as w: w.write(open(queue + '.taken', encoding='utf-8').read())
            os.remove(queue + '.taken')
        texts = list(dict.fromkeys(l.strip() for l in open(work, encoding='utf-8'))) if os.path.exists(work) else []
        mod, stamp = accent()
        # Words whose learned spelling failed under older rules are tried again under the current ones.
        for f in glob.glob(os.path.join(WORDS, '*.json')):
            e = json.load(open(f, encoding='utf-8'))
            if mod and not (e.get('learned') or {}).get('ok') and e.get('accent') != stamp: texts.append(e['text'])
        texts = list(dict.fromkeys(texts))
        if not texts:
            if os.path.exists(work): os.remove(work)
            return
        if knn is None:
            with contextlib.redirect_stdout(sys.stderr):
                knn = torch.hub.load('bshall/knn-vc', 'knn_vc', prematched=True, trust_repo=True, pretrained=True, device='cpu', verbose=False)
            matching = reference(knn, False)
        with tempfile.TemporaryDirectory() as d:
            entries, checks = {}, {}
            for i, text in enumerate(texts):
                key = word_key(text)
                path = os.path.join(WORDS, f'{key}.json')
                entry = json.load(open(path, encoding='utf-8')) if os.path.exists(path) else {'text': text}
                if not entry.get('recording'):
                    src = os.path.join(d, f'{i}-uk.wav'); raw(text, src)
                    y = knn.match(knn.get_features(load16(src)), matching, topk=k).cpu()
                    y = trim(AF.resample(y[None], 16000, RATE)[0])
                    active = y[y.abs() > 0.01]
                    if len(active): y = y * (ENGLISH_ACTIVE_RMS / active.pow(2).mean().sqrt())
                    save(os.path.join(WORDS, f'{key}.wav'), (y.clamp(-1, 1).numpy() * 32767).astype(np.int16), RATE)
                    entry['recording'] = f'{key}.wav'
                if mod:
                    say = mod.sentence(text).rstrip(' .,;:!?')
                    rawf, fx = os.path.join(d, f'{i}-en.wav'), os.path.join(d, f'{i}-en-fx.wav')
                    raw(say, rawf)
                    subprocess.run(['node', FX, rawf, fx], check=True)   # heard as it will be heard: with her effect
                    checks[fx] = key
                    entry['learned'] = {'say': say, 'heard': '', 'ok': False}
                    entry['accent'] = stamp
                entries[key] = entry
            for f, heard in whisper(list(checks)).items():
                e = entries[checks[f]]
                e['learned'].update(heard=heard, ok=understood(e['text'], heard))
            for key, entry in entries.items():
                write_entry(key, entry)
                print(f"{entry['text']}: recording made; learned spelling {(entry.get('learned') or {}).get('say', '-')!r} "
                      f"heard as {(entry.get('learned') or {}).get('heard', '-')!r} -> {'used' if (entry.get('learned') or {}).get('ok') else 'recording used'}",
                      file=sys.stderr, flush=True)
        os.remove(work) if os.path.exists(work) else None


def main():
    ap = argparse.ArgumentParser(description='Ukrainian in the English Adjutant\'s voice (kNN-VC).')
    ap.add_argument('text', nargs='*', help='the line; read from stdin when left out')
    ap.add_argument('--k', type=int, default=2, help='nearest moments of her voice averaged per frame (default 2)')
    ap.add_argument('--out', help='write the result here (default: a file in the cache, its path printed)')
    ap.add_argument('--no-fx', action='store_true', help='leave out her effect')
    ap.add_argument('--convert-all', action='store_true', help='convert the English words too, not only the Cyrillic ones')
    ap.add_argument('--play', action='store_true', help='play the result')
    ap.add_argument('--rebuild-reference', action='store_true', help='speak her reference lines again')
    ap.add_argument('--learn-queue', action='store_true', help='make the versions of the Ukrainian words queued by the speaker (src/node/ukrainian-words.ts)')
    ap.add_argument('--after', type=float, default=0, help='with --learn-queue: wait this many seconds first')
    a = ap.parse_args()
    if a.learn_queue:
        torch.set_num_threads(os.cpu_count())
        return learn_queue(a.k, a.after)
    text = ' '.join(a.text).strip() or sys.stdin.read().strip()
    if not text:
        ap.error('no text')
    for f in (SAY, FX):
        if not os.path.exists(f):
            sys.exit(f'{f} is missing: run npm run build:cli')

    torch.set_num_threads(os.cpu_count())
    with contextlib.redirect_stdout(sys.stderr):   # the models announce themselves; stdout carries only the result's path
        knn = torch.hub.load('bshall/knn-vc', 'knn_vc', prematched=True, trust_repo=True, pretrained=True, device='cpu', verbose=False)
    matching = reference(knn, a.rebuild_reference)

    out = a.out or os.path.join(CACHE, 'lines', hashlib.sha1(f'{text}|{a.k}|{a.no_fx}|{a.convert_all}|mixed'.encode()).hexdigest()[:16] + '.wav')
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        pieces = []
        for i, (ukrainian, part, pause) in enumerate([(True, text, 0)] if a.convert_all else runs(text)):
            src = os.path.join(d, f'{i}.wav')
            raw(part, src)
            if ukrainian:
                x = knn.match(knn.get_features(load16(src)), matching, topk=a.k).cpu()
                x = AF.resample(x[None], 16000, RATE)[0]
            else:
                x = load(src)
            pieces += [level(trim(x)), torch.zeros(int(RATE * pause))]
        voice = torch.cat(pieces[:-1])
        line = os.path.join(d, 'line.wav')
        save(line if not a.no_fx else out, (voice.clamp(-1, 1).numpy() * 32767).astype(np.int16), RATE)
        if not a.no_fx:
            subprocess.run(['node', FX, line, out], check=True)
    print(out)
    if a.play:
        subprocess.run(['paplay', out], check=False)


if __name__ == '__main__':
    main()
