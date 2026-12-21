## 1. Extension

- [x] 1.1 `messages.js` `announce()`: "Message from <source>." for every line, no opening for a bare line, leading alert words stripped from every body; Ukrainian likewise
- [x] 1.2 `extension.js` `run()`: pass `--alert` with `--priority` for an alert; doc comments
- [x] 1.3 Tests in `messages.test.js` and `outcome.test.js`; README

## 2. Skills

- [x] 2.1 `adjutant-online/SKILL.md`: needs-owner report and owner-only question through `say.js --priority --alert`
- [x] 2.2 `spell/core.md`: the same for a worker's report and a reply holding an owner-only question
- [x] 2.3 `spell/narrate.md`, `spell/ukrainian.md`, `spell/clear-speech-card.md`, `clear-speech/SKILL.md`, `clear-speech/references/adjutant-style.md`, `phone/README.md`: no fixed alert words

## 3. Specs

- [x] 3.1 Delta specs for `notification-source`, `reading-interruption`, `peer-talk`, `phone-voice`, `cross-session-speech`
- [x] 3.2 Bring the `turn-outcome-lines` delta specs into line
- [x] 3.3 `openspec validate alert-only-on-interruption`

## 4. Checks

- [x] 4.1 `npm test` and the extension tests
- [x] 4.2 Rebuild (`npm run build:vscode`, which includes `build:cli`; `scripts/build-phone-project.sh`), run `scripts/install-skills.sh`
- [x] 4.3 Silent check with a stub speaker: with no reading, `say.js --priority --alert` speaks the line without the words; with a reading held, it opens with "Priority alert!"; Ukrainian with "Увага!"
- [ ] 4.4 (extension installed 2026-12-22; phone files still to upload) Install `adjutant-voice-notify.vsix` into VS Code and reload the window (the installed 0.1.24 copy still opens failures with "Priority alert from"); re-upload `phone/dist/clear-speech-card.md` and `ukrainian.md` to the phone Project
- [x] 4.5 Owner listens: a failure notification with nothing reading, and one during a spell reading
