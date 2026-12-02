## 1. Number words

- [x] 1.1 In `src/tts/text.ts`, add `cardinal(n)` (no "and", up to 999,999,999,999), `ordinal(n)`, `digits(s)` (one at a time, "zero" for 0) and `year(n)`
- [x] 1.2 Unit tests: 0, 7, 13, 20, 21, 100, 128, 1000, 1234, 1,000,000, 1st, 2nd, 3rd, 11th, 22nd, 2000, 2009, 2026, 1998

## 2. The number step

- [x] 2.1 Add number-token recognition: thousands groups, decimals, sign, `$ € £`, `%`, unit suffixes, ordinal suffixes, `v` prefix, `a/b`, `a-b`, letter-digit tokens, hashes; leave `14:30`, `2026-12-01` and paths alone
- [x] 2.2 Add `speakNumbers(text)` with the rule order from design decision 2, the label-word list, the unit table, and Cyrillic sentences left alone
- [x] 2.3 Unit tests for every scenario in `specs/speakable-numbers/spec.md`, plus the risk cases: "Deleted 1234 files" (count), "Deleted 1234 Files" mid-sentence, `deadbeef` (no digit, untouched), `in 2026 rows`, `-5`, `1 second`

## 3. Wire it in

- [x] 3.1 Add `prepareSpeech(text, context)` (paths, then numbers) and call it in `src/tts/client.ts` and `src/node/speak.ts` in place of `speakPaths`, keeping the `short` fallback for paths
- [x] 3.2 Update the `speakable-paths` test for `1/2` and `11/29`: unchanged by `speakPaths`, read by `prepareSpeech`
- [x] 3.3 Confirm the page and the phone build still work, and that `recent-notifications/*.txt` keeps the digits

## 4. Rewording rules

- [x] 4.1 Extend repair C in `skills/clear-speech/SKILL.md` with the number readings, "zero", the hash rule and the examples from design decision 4
- [x] 4.2 Add the transcribed number lines to `skills/clear-speech/references/adjutant-style.md`
- [x] 4.3 Update `skills/spell/clear-speech-card.md` to match, and rebuild the extension's copy (`npm run build:vscode`)

## 5. Verify

- [x] 5.1 Add a sentence with numbers to `scripts/offline-check.sh` and run it with the network off
- [x] 5.2 Speak "Experiment 2273 progressing. Port 8080 is open. Build took 3.5s. Merged commit 2f02c3b. 3/5 passed." and check by ear
- [x] 5.3 Run the full test suite and the builds (`npm test`, `npm run build:cli`, `npm run build:vscode`, page build)
