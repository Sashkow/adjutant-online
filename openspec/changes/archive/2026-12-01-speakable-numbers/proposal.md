## Why

Numbers reach espeak as digits, and espeak reads them one way whatever the context: `2273` is "two thousand two hundred seventy-three" even when it is an ID, `3/5 passed` comes out with a "slash", `2f02c3b` is a jumble, and `250ms` loses its unit. The Adjutant reads numbers by context. Her SC1 lines, transcribed from the game audio in `sc1-sounds/` on 2026-12-01, show it: "Sixteen outland stations", "sector four", "Test subject twenty-three", "Experiment two two seven three", "The T two eighty S C V". Agent messages are full of counts, codes, versions, ports and hashes, so this matters for almost every notification.

## What Changes

- Digits in English text are turned into words before synthesis, read by context:
  - counts and short labels (up to three digits) as ordinary number words: "sixteen stations", "exit code one hundred twenty-eight";
  - long IDs (four digits or more after a label word or a capitalised name) one digit at a time: "experiment two two seven three", "port eight zero eight zero";
  - years after "in", "since", "by", "from", "until", "before", "after" or "of" as years: "twenty twenty-six";
  - a letter code followed by a number in pairs, like her "T two eighty";
  - decimals, versions, percentages, units, ranges, ratios, ordinals, money, signs and thousands separators each in their spoken form.
- The digit 0 is always "zero", never "oh". ("Oh" belongs only in clock times, which come in the `speakable-times` change.)
- Commit hashes are said as the first four characters, spelled: "two F zero two". Other letter-and-digit codes are spelled: "M P three", "B zero five".
- Two layers, as for paths: the clear-speech rules get a number repair, so the model writes the words with full context, and a deterministic backstop handles every number the model left as digits.
- The path step leaves fractions and ratios such as `1/2` and `3/5` alone, and the number step reads them after it.

## Capabilities

### New Capabilities
- `speakable-numbers`: how numbers in spoken English text are turned into words by context. Covers the context classes, zero, codes and hashes, the backstop's place in the pipeline, and the clear-speech repair.

### Modified Capabilities
- `speakable-paths`: "Ordinary slashes are left alone" no longer promises that `1/2` and `11/29` are spoken unchanged. The path step still leaves them alone, and the number step now reads them.

## Impact

- `src/tts/text.ts`: a new pure function `speakNumbers(text)` with unit tests in `src/tts/text.test.ts`, plus a shared `prepareSpeech(text, context)` that runs paths and then numbers. The `speakable-times` change adds its own step to it.
- `src/tts/client.ts` and `src/node/speak.ts`: call `prepareSpeech` where they call `speakPaths` today. This covers the browser page, the phone build, the CLI and the VS Code notifications.
- `skills/clear-speech/SKILL.md` (copied into `vscode-extension/clear-speech.md` by `npm run build:vscode`), `skills/clear-speech/references/adjutant-style.md` with the transcribed number lines, and `skills/spell/clear-speech-card.md`.
- `scripts/offline-check.sh`: a sentence with numbers.
- No new dependencies. Ukrainian (Cyrillic) sentences are left unchanged.
