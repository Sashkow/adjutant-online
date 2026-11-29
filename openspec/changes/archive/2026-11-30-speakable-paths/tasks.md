## 1. Word list

- [x] 1.1 Pick a permissively licensed English word-frequency list, and record its source and licence in `src/tts/data/README.md`
- [x] 1.2 Add `scripts/build-word-list.py`, which writes the top 20,000 lower-case words, gzip-compressed, to `src/tts/data/words.txt.gz` (check the size is under about 80 KB)
- [x] 1.3 Add a lazy loader that works in Node, the browser page and the phone build, and confirm all three bundles include or fetch it offline

## 2. Name splitting and kind words

- [x] 2.1 In `src/tts/text.ts`, add `splitName(name)`: separators, digit/letter and case boundaries, acronyms up to 4 capitals spaced as letters
- [x] 2.2 Add minimum-cost segmentation for unknown lower-case runs of 7+ letters, accepted only when every part is a listed word
- [x] 2.3 Add the extension kind-word table and the exact-name table (`package.json`, `README.md`, `LICENSE`, `SKILL.md`, `.gitignore`), with the unknown-extension letters fallback
- [x] 2.4 Unit tests in `src/tts/text.test.ts`: `MirrorbyUdayNakade`, `voice_listen_test`, `adjutant-online`, `img2threejs`, `Nakade`, `HTTPServer`, `xq7zt`

## 3. Path recognition and the phrase

- [x] 3.1 Add path recognition (anchors, a known extension, bare names), with trailing punctuation and `:line` suffixes split off
- [x] 3.2 Add `speakPaths(text, context)`: kind-first phrase, the larger-place rules in order, the root form, the file-directly-in-place form, folder paths, Cyrillic sentences left alone
- [x] 3.2a Add the relative-place table ("at this location", "directly below our position", "beneath this area", "the adjacent <x> folder", "just outside our position", "within our defensive perimeter"), and the folder-only form when there is no working folder
- [x] 3.3 Unit tests for every scenario in `specs/speakable-paths/spec.md`, including the untouched `1/2`, `11/29` and `read/write`

## 4. Wire the backstop in

- [x] 4.1 Call `speakPaths` in `src/tts/client.ts` after `checkText` and before `splitParagraphs`, keep the 1,000-character limit on the original text, and trim the larger place if the result grows past it
- [x] 4.2 Pass `context` from `src/node/say.ts`: home folder, `position` (the working folder of the speaking or notifying session), and known projects (git root and split folder name)
- [x] 4.3 Let the VS Code extension pass the notifying session's working folder to the speaker program (a new CLI option), and leave the saved `recent-notifications/*.txt` unchanged
- [x] 4.4 Confirm the page and the phone build call `speakPaths` with no context and still work

## 5. Rewording rules

- [x] 5.1 Add repair "E. Path" to Step 2 of `skills/clear-speech/SKILL.md`, outside the three-repair limit, with the examples from design decision 7, the "detected" variant, and the updated "located in" frame row with the relative-place exception
- [x] 5.2 Rebuild the extension's copy (`npm run build:vscode`), and add a test in `vscode-extension/messages.test.js` that `accept()` keeps a rewording that grew by the path phrase
- [x] 5.3 Check that the spell skill picks up the new rule, by reading aloud a reply that contains a path

## 6. Verify

- [x] 6.1 Add a path sentence to `scripts/offline-check.sh` and run it with the network off
- [x] 6.2 Re-speak the 2026-11-29 21:02 notification text, with rewording on and off, and confirm by ear that the ending is clear
- [x] 6.3 Run the full test suite and the builds (`npm test`, `npm run build:cli`, `npm run build:vscode`, page build)
