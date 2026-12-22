## Why

The English Adjutant cannot say Ukrainian well: her voice model has no Ukrainian sounds, so a Ukrainian name inside an English line is said by a different voice, Piper's Ukrainian one. The owner asked for the Ukrainian voice to be turned into hers (2026-12-21, "try this and play some example results"), named the result "kneighbour voice" (2026-12-22), and then asked that Ukrainian words met inside English speech get better over time: "after you finished speaking in background you run recording it in kneighbour voice and next time try to silently speak in learned english voice … give to whisper and if whisper recognizes, do that and if not, use the recording, and if there is no recording fallback to usual ukrainian voice". The owner approved the result by ear (2026-12-22, "it is good").

## What Changes

- `scripts/kneighbour-voice.py`: text in the Adjutant's own voice. Cyrillic words are spoken by the Ukrainian voice without effect, converted with kNN-VC (WavLM features matched to her raw voice, k = 2 by default, HiFi-GAN vocoder), and her effect is laid over the whole line; Latin words stay in her English voice (`--convert-all` converts them too). Her reference is the lines in `scripts/kneighbour-voice-reference.txt`, spoken raw once and kept with their features in `~/.cache/adjutant-vc`.
- `src/node/kneighbour-fx.ts` (built to `dist-cli/kneighbour-fx.js` by `npm run build:cli`): her pitch shaping and effect chain on a WAV that is already recorded.
- `scripts/ukrainian-accent.py`: the English-voice spelling of Ukrainian learned in training sessions six to nine, recovered from the session transcript.
- A Ukrainian word in a mostly English sentence is said by, in this order: her English voice with the learned spelling, if the recogniser (Whisper medium) understood that spelling; her kneighbour recording of the word; the Ukrainian voice. The first time, the word is queued, and after the line has played `kneighbour-voice.py --learn-queue` makes the recording and checks the spelling in the background. Words that failed are checked again when the learned rules change. `ADJUTANT_UKRAINIAN_WORDS=off` turns it off.
- A request for the raw voice (`ADJUTANT_RAW_DIR`) always synthesises the line, never reusing a kept rendering.
- The key of a kept rendering includes the state of the word store, so a line is made again when one of its Ukrainian words gets a better version; every kept line is made once more after this change.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `ukrainian-speech`: Ukrainian words inside English speech move from the Ukrainian voice to the Adjutant's own voice as better versions are made.

## Impact

- `src/tts/engines/ukrainian.ts` (`UkrainianWords`, `englishContext`), `src/node/ukrainian-words.ts` and its test, `src/node/speak.ts`.
- `scripts/kneighbour-voice.py`, `scripts/kneighbour-voice-reference.txt`, `scripts/ukrainian-accent.py`, `src/node/kneighbour-fx.ts`, `vite.kneighbour.config.ts`, `package.json` (`build:cli`).
- Needs, outside the repo: a Python with torch, torchaudio and numpy at `~/.cache/adjutant-vc/venv` (CPU builds), the kNN-VC models through torch.hub (about 1.3 GB), and faster-whisper with the medium model for the check. Without them the speaker keeps the Ukrainian voice.
