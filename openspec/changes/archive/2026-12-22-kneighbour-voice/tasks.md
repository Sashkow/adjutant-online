## 1. Kneighbour voice

- [x] 1.1 `src/node/kneighbour-fx.ts` and its build in `build:cli`
- [x] 1.2 `scripts/kneighbour-voice.py`: raw → kNN-VC → effect, reference kept with its features, k = 2, Latin words in the English voice, `--convert-all`
- [x] 1.3 `ADJUTANT_RAW_DIR` always synthesises

## 2. Ukrainian words inside English

- [x] 2.1 `scripts/ukrainian-accent.py` recovered from the training sessions
- [x] 2.2 `UkrainianWords` and `englishContext` in the bilingual engine; the order learned spelling, recording, Ukrainian voice
- [x] 2.3 `src/node/ukrainian-words.ts`: the store, the queue, the stamp in the kept-rendering key, the background job
- [x] 2.4 `kneighbour-voice.py --learn-queue`: recording, learned spelling checked by Whisper with her effect, retry when the rules change
- [x] 2.5 Tests in `src/node/ukrainian-words.test.ts`

## 3. Checks

- [x] 3.1 `tsc --noEmit` and `vitest run` pass
- [x] 3.2 The owner listened to an English line with Ukrainian city names before and after the background job (2026-12-22)
