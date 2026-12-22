"""Ukrainian words for the English voice: Ukrainian text turned into `[[ipa]]` clauses for Piper's English model.

Recovered from training sessions six to nine (scratchpad learn6.py ... learn11.py, after patch-latin.py,
patch-pending.py and patch-text-lex.py), where the English Adjutant (en_US-libritts_r-medium) learned to say
Ukrainian with an English accent, scored by Ukrainian Whisper. The letter rules below are learn11.py's
`word()` and `sentence()` unchanged; the training loop, Whisper, recording and speech code are left out.

CONFIG is what session nine used: learn11.py's default mapping with the result of training 1
(learn-result.json, the best measured on unseen text) laid over it. It holds the IPA for each sounded
letter (а е и і о у г х р в ц л), the softening before я/ю/є ('soft'), the soft sign ('ь'), в at the end
of a word ('final_v'), vowel length ('length'), how stress is marked ('stress_mark') and the positional
rules (reflexive, v_before_cons, j_after_vowel, unstressed_ey, before_i, pace), which training 1 left at
their defaults.

Stress comes from the repo's stress dictionary (src/tts/uk/stress.ts markStress over spellNumbers, as the
sessions marked their sentences, run with `npx tsx` from the repo root); a stress mark ◌́ already in the
text is kept. A word with no known stress is stressed on its first vowel.

The lexicon (LEXICON_FILE) holds words learned one by one: an entry with 'ipa' replaces the rules for that
word; an entry with 'text' is a plain English spelling said as its own clause, outside the brackets.

    python3 scripts/ukrainian-accent.py "Він був листоно́шею в Амстерда́мі."
    node dist-cli/say.js -- "$(python3 scripts/ukrainian-accent.py 'Він був листоно́шею в Амстерда́мі.')"
"""
import functools, json, os, re, subprocess, sys, unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LEXICON_FILE = os.path.expanduser('~/.cache/adjutant-vc/training/lexicon.json')
ACUTE = '\u0301'

# --- the mapping ---------------------------------------------------------------------------------
# learn11.py's defaults, then training 1's learned values (learn-result.json, 'config') laid over them.
CONFIG = {
    'а': 'ʌ', 'е': 'ɛ', 'и': 'ɪ', 'і': 'iː', 'о': 'oʊ', 'у': 'uː',
    'г': 'h', 'х': 'k', 'р': 'ɹ', 'в': 'v', 'ц': 'ts', 'л': 'l',
    'soft': 'j',          # consonant before я/ю/є: 'j' (n-ya), 'ʲ', or '' (no softening)
    'ь': '',              # soft sign: '', 'ʲ', 'j'
    'final_v': 'w',       # в after a vowel at the end of a word
    'length': 'all',      # 'all': long vowels keep ː; 'stressed': only the stressed vowel is long
    'stress_mark': 'mark',   # 'mark', 'mark_long' (and lengthen it), 'secondary' (and a lighter one two syllables away), 'none'
    'reflexive': 'letters', 'v_before_cons': 'v', 'j_after_vowel': 'j',
    'unstressed_ey': 'keep', 'before_i': '', 'pace': 'normal',   # positional rules: never changed by training 1
}
# The alternatives the training tried for each key.
OPTIONS = {
    'а': ['ɑː', 'a', 'ʌ', 'æ'],
    'и': ['ɪ', 'ɨ', 'ə', 'ɛ'],
    'о': ['ɔː', 'ɔ', 'oʊ', 'o'],
    'е': ['ɛ', 'e', 'eɪ'],
    'і': ['iː', 'i'],
    'у': ['uː', 'u', 'ʊ'],
    'г': ['h', 'ɦ', 'ɡ'],
    'х': ['h', 'x', 'k'],
    'р': ['ɹ', 'r', 'ɾ'],
    'в': ['v', 'ʋ', 'w'],
    'л': ['l', 'ɫ'],
    'soft': ['j', 'ʲ', ''],
    'ь': ['', 'ʲ', 'j'],
    'final_v': ['w', 'v', 'u'],
    'length': ['all', 'stressed'],
    'stress_mark': ['mark', 'mark_long', 'secondary', 'none'],
    'reflexive': ['letters', 'fused'],       # -ться, -шся: letter by letter, or as said: -ця, -ся
    'v_before_cons': ['v', 'w', 'u'],        # в before a consonant (вже, вдома, автор)
    'j_after_vowel': ['j', 'ɪ'],             # й closing a syllable (мій, край): a consonant, or a glide
    'unstressed_ey': ['keep', 'ɪ', 'ə'],     # unstressed е and и drift together
    'before_i': ['', 'ʲ'],                   # consonants before і are slightly softened
    'pace': ['normal', 'slow'],              # slower ('⟨slow⟩' prefix; the session slowed the clip with ffmpeg atempo=0.85)
}
VOWELS = 'аеєиіїоуюя'
CONS = {'б': 'b', 'ґ': 'ɡ', 'д': 'd', 'ж': 'ʒ', 'з': 'z', 'й': 'j', 'к': 'k', 'м': 'm', 'н': 'n', 'п': 'p',
        'с': 's', 'т': 't', 'ф': 'f', 'ч': 'tʃ', 'ш': 'ʃ', 'щ': 'ʃtʃ'}
CONS_SOFTABLE = 'дтзсцлнрбпвмфкгх'


def cons(ch, c):
    return c[ch] if ch in 'гхрвцл' else CONS.get(ch)


def vowel(ch, c):
    if ch in 'аеиіоу': return c[ch]
    return {'є': c['е'], 'ю': c['у'], 'я': c['а'], 'ї': c['і']}[ch]


# --- the lexicon ---------------------------------------------------------------------------------
LEX = json.load(open(LEXICON_FILE)) if os.path.exists(LEXICON_FILE) else {}   # word (no stress mark) -> learned form


def lex_key(w):
    return unicodedata.normalize('NFC', unicodedata.normalize('NFD', w.lower()).replace(ACUTE, '')).strip(".,:;!?—–…«»'’")


def plain(w):
    return unicodedata.normalize('NFC', unicodedata.normalize('NFD', w.lower()).replace(ACUTE, ''))


# --- stress --------------------------------------------------------------------------------------
STRESS_JS = """(async () => {
  const { readFileSync } = await import('node:fs');
  const root = process.env.UK_ACCENT_ROOT;
  const { markStress, openStress, unpackStress } = await import('file://' + root + '/src/tts/uk/stress.ts');
  const { spellNumbers } = await import('file://' + root + '/src/tts/uk/numbers.ts');
  const gz = readFileSync(root + '/src/tts/uk/uk-stress.bin.gz');
  const dict = openStress(await unpackStress(gz.buffer.slice(gz.byteOffset, gz.byteOffset + gz.byteLength)));
  const lines = JSON.parse(readFileSync(0, 'utf8'));
  console.log(JSON.stringify(lines.map((l) => markStress(spellNumbers(l), dict))));
})();"""


@functools.lru_cache(maxsize=4096)
def stress(text):
    """`text` with a stress mark after the stressed vowel of every word the repo's dictionary knows.
    Words already marked stay as they are. Unchanged if node or tsx is not available."""
    try:
        r = subprocess.run(['npx', '--no-install', 'tsx', '--eval', STRESS_JS], input=json.dumps([text]), cwd=ROOT,
                           env={**os.environ, 'UK_ACCENT_ROOT': ROOT}, capture_output=True, text=True, timeout=60, check=True)
        return json.loads(r.stdout.strip().splitlines()[-1])[0]
    except Exception as e:
        print(f'ukrainian-accent: no stress dictionary ({e.__class__.__name__}); first-vowel stress', file=sys.stderr)
        return text


# --- words and sentences -------------------------------------------------------------------------
def _word(w, c, use_lex=True, shift=0):
    """learn11.py's word(): one stress-marked Ukrainian word as English-model IPA."""
    if use_lex and lex_key(w) in LEX and LEX[lex_key(w)].get('ipa'): return LEX[lex_key(w)]['ipa']
    w = unicodedata.normalize('NFC', w.lower())   # NFC: й and ї stay single letters; the stress mark stays separate
    if c.get('reflexive') == 'fused':   # -ться is said -ц(ц)я, -шся is said -с(с)я
        w = re.sub('ться(?=\\W*$)', 'цця', w); w = re.sub('шся(?=\\W*$)', 'сся', w)
    letters = []          # (letter, stressed)
    for ch in w:
        if ch == ACUTE and letters: letters[-1] = (letters[-1][0], True)
        elif ch in "'’": letters.append(("'", False))
        elif ch in VOWELS or ch in 'ь' or cons(ch, c) or ch in CONS: letters.append((ch, False))
    out = []              # list of (ipa, is_vowel, stressed)
    skip = set()
    for i, (ch, st) in enumerate(letters):
        prev = letters[i - 1][0] if i else None
        nxt = letters[i + 1][0] if i + 1 < len(letters) else None
        if ch == "'": continue
        if ch == 'ь':
            if c['ь']: out.append((c['ь'], False, False))
            continue
        if ch in VOWELS:
            v = vowel(ch, c)
            if ch in 'єюяї':
                after_cons = prev is not None and prev not in VOWELS and prev != "'" and prev != 'й'
                if ch == 'ї' or not after_cons: out.append(('j', False, False))
                elif c['soft']: out.append((c['soft'], False, False))
            out.append((v, True, st))
            continue
        if ch == 'в' and prev is not None and prev in VOWELS and nxt is None:
            out.append((c['final_v'], False, False)); continue
        if ch == 'в' and nxt is not None and nxt not in VOWELS and nxt not in "'’ь" and (prev is None or prev in VOWELS):
            out.append((c.get('v_before_cons', 'v'), False, False)); continue
        if ch == 'д' and nxt in ('ж', 'з') and c.get('affricate') == 'one':
            out.append(('dʒ' if nxt == 'ж' else 'dz', False, False)); skip.add(i + 1); continue
        if i in skip: continue
        if ch == 'й' and prev is not None and prev in VOWELS and (nxt is None or nxt not in VOWELS) and c.get('j_after_vowel') == 'ɪ':
            out.append(('ɪ', False, False)); continue
        if nxt == 'і' and ch in CONS_SOFTABLE and c.get('before_i'):
            out.append((cons(ch, c) + c['before_i'], False, False)); continue
        out.append((cons(ch, c), False, False))
    if not any(v for _, v, _ in out): return ''.join(p for p, _, _ in out)
    if not any(st for _, v, st in out if v):
        first = next(i for i, (_, v, _) in enumerate(out) if v)
        out[first] = (out[first][0], True, True)
    vowel_at = [i for i, (_, v, _) in enumerate(out) if v]
    stress_v = next(k for k, i in enumerate(vowel_at) if out[i][2])
    if shift:   # a word-level experiment: the stress moved one syllable earlier or later
        stress_v = max(0, min(len(vowel_at) - 1, stress_v + shift))
        out = [(p, v, False) for p, v, _ in out]
        out[vowel_at[stress_v]] = (out[vowel_at[stress_v]][0], True, True)
    if c.get('unstressed_ey', 'keep') != 'keep':
        plain_vowels = [ch for ch, _ in letters if ch in VOWELS]
        for k, i in enumerate(vowel_at):
            if k != stress_v and k < len(plain_vowels) and plain_vowels[k] in 'еи':
                out[i] = (c['unstressed_ey'], True, False)

    def onset_of(i):
        return i - 1 if i > 0 and not out[i - 1][1] else i
    mark = c.get('stress_mark', 'mark')
    primary = onset_of(vowel_at[stress_v])
    secondary = None
    if mark == 'secondary' and len(vowel_at) >= 3:   # a lighter stress two syllables away
        other = stress_v - 2 if stress_v >= 2 else stress_v + 2
        if 0 <= other < len(vowel_at): secondary = onset_of(vowel_at[other])
    ipa = []
    for i, (p, v, st) in enumerate(out):
        if v and c['length'] == 'stressed':
            p = p.replace('ː', '')
            if st and not p.endswith('ʊ') and len(p) == 1: p += 'ː'
        if v and st and mark == 'mark_long' and 'ː' not in p and len(p) == 1: p += 'ː'
        if i == primary and mark != 'none': ipa.append('ˈ')
        elif i == secondary: ipa.append('ˌ')
        ipa.append(p)
    return ''.join(ipa)


def _sentence(s, c):
    """learn11.py's sentence(): a stress-marked sentence as [[ipa]] clauses, lexicon 'text' entries as plain clauses."""
    body = re.sub(r'[.!?…]+\s*$', '', s)
    clauses = [x for x in re.split(r'\s*[,;:—–]\s*', body) if x.strip()]
    parts = []
    for cl in clauses:   # phoneme runs in [[...]]; a word learned as an English spelling is its own plain clause
        run = []
        for w in cl.split():
            w = re.sub(r'[«»"()]', '', w)
            e = LEX.get(lex_key(w))
            if e and e.get('text'):
                if run: parts.append('[[' + ' '.join(run) + ']]'); run = []
                parts.append(e['text'])
            else:
                x = _word(w, c)
                if x: run.append(x)
        if run: parts.append('[[' + ' '.join(run) + ']]')
    out = ', '.join(parts) + '.'
    return ('⟨slow⟩' + out) if c.get('pace') == 'slow' else out


def word(w, c=CONFIG, use_lex=True, shift=0):
    """One Ukrainian word as IPA for the English voice (wrap it in [[...]] for the speaker).
    A lexicon 'text' entry has no IPA: its text is returned instead, to be said outside the brackets."""
    if use_lex:
        e = LEX.get(lex_key(w))
        if e and not e.get('ipa') and e.get('text'): return e['text']
    return _word(stress(w) if ACUTE not in unicodedata.normalize('NFD', w) else w, c, use_lex, shift)


def sentence(s, c=CONFIG):
    """A Ukrainian sentence as the text to give the speaker (node dist-cli/say.js) so the English voice says it."""
    return _sentence(stress(s), c)


# --- what the training used to choose and report -------------------------------------------------
def keys_in(w):
    """The CONFIG keys a word exercises."""
    t = plain(w)
    ks = [k for k in OPTIONS if len(k) == 1 and k in t]
    if re.search('[бвгґджзклмнпрстфхцчшщ][яює]', t): ks.append('soft')
    if 'ь' in t: ks.append('ь')
    if re.search('[аеєиіїоуюя]в$', t): ks.append('final_v')
    if re.search('(ться|шся)$', t): ks.append('reflexive')
    if re.search('(^|[аеєиіїоуюя])в[бвгґджзклмнпрстфхцчшщ]', t): ks.append('v_before_cons')
    if re.search('[аеєиіїоуюя]й($|[^аеєиіїоуюя])', t): ks.append('j_after_vowel')
    if len(re.findall('[аеєиіїоуюя]', t)) >= 2 and re.search('[еи]', t): ks.append('unstressed_ey')
    if re.search('[дтзсцлнрбпвмфкгх]і', t): ks.append('before_i')
    return ks


LAT = [('tion', 'шн'), ('ough', 'оу'), ('sch', 'ск'), ('sh', 'ш'), ('ch', 'ч'), ('th', 'т'), ('ph', 'ф'), ('wh', 'в'), ('ck', 'к'),
       ('ee', 'і'), ('ea', 'і'), ('oo', 'у'), ('ou', 'ау'), ('ow', 'оу'), ('ai', 'ей'), ('ay', 'ей'), ('oy', 'ой'), ('qu', 'кв'),
       ('a', 'а'), ('b', 'б'), ('c', 'к'), ('d', 'д'), ('e', 'е'), ('f', 'ф'), ('g', 'г'), ('h', 'х'), ('i', 'і'), ('j', 'дж'),
       ('k', 'к'), ('l', 'л'), ('m', 'м'), ('n', 'н'), ('o', 'о'), ('p', 'п'), ('q', 'к'), ('r', 'р'), ('s', 'с'), ('t', 'т'),
       ('u', 'а'), ('v', 'в'), ('w', 'в'), ('x', 'кс'), ('y', 'і'), ('z', 'з')]


def cyrillic_only(t):
    """What the recogniser wrote in Latin letters, respelled in Cyrillic, so the Ukrainian voice reads all of it as heard."""
    def one(m):
        w, out, i = m.group(0).lower(), '', 0
        while i < len(w):
            for a, b in LAT:
                if w.startswith(a, i):
                    out += b; i += len(a); break
            else:
                i += 1
        return out
    return re.sub(r"[A-Za-z]+", one, t)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('usage: ukrainian-accent.py "Ukrainian text"')
    print(sentence(' '.join(sys.argv[1:])))
