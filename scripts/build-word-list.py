#!/usr/bin/env python3
"""Build src/tts/data/words.txt.gz: the 20,000 most common English words, one per
line, most common first, lower-case, gzip-compressed.

Source: the wordninja package (MIT, https://github.com/keredson/wordninja), whose
list is ordered by English Wikipedia unigram frequency.

    pip download wordninja --no-deps --no-binary :all: -d /tmp/wn
    tar xzf /tmp/wn/wordninja-*.tar.gz -C /tmp/wn
    python3 scripts/build-word-list.py /tmp/wn/wordninja-2.0.0/wordninja/wordninja_words.txt.gz
"""
import gzip, re, sys, pathlib

COUNT = 20000
src = sys.argv[1]
out = pathlib.Path(__file__).resolve().parent.parent / 'src/tts/data/words.txt.gz'

words = []
seen = set()
with gzip.open(src, 'rt', encoding='utf8') as f:
    for line in f:
        w = line.strip().lower()
        if not re.fullmatch(r'[a-z]+', w) or w in seen:
            continue
        # One-letter "words" make nonsense splits; only "a" is kept.
        if len(w) == 1 and w != 'a':
            continue
        seen.add(w)
        words.append(w)
        if len(words) == COUNT:
            break

with gzip.GzipFile(out, 'wb', 9, mtime=0) as g:
    g.write(('\n'.join(words) + '\n').encode())
print(f'{len(words)} words, {out.stat().st_size} bytes -> {out}')
