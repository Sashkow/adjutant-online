# Data for the speech text rules

`words.txt.gz` — the 20,000 most common English words, lower-case, one per line,
most common first. Used by `speakPaths` in `../text.ts` to split glued file names
("Mirrorby" → "Mirror by"). Built by `scripts/build-word-list.py`.

Source: the word list of [wordninja](https://github.com/keredson/wordninja) by
Derek Anderson, MIT licence, which orders English Wikipedia words by unigram
frequency. Single letters other than "a" and anything that is not plain a–z are
dropped.
