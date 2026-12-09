## 1. Speaker

- [x] 1.1 `say.ts`: `--plain` (no opening tone) and `--tail-blip` (the paragraph blip appended to the same audio); `[new]` sounds the blip before the words after it (`markNewTerms`, `splitAtNewTerms` in `text.ts`, with unit tests)
- [x] 1.2 Rebuild the CLI (`npm run build:cli`)

## 2. Slow reading script

- [x] 2.1 `read-aloud.sh --slow`: one line per spoken unit, the `[hard]` marker after `[topic:]` (long pause, no beep, design decision 3), pauses from `ADJUTANT_SLOW_PAUSE` / `ADJUTANT_SLOW_HARD_PAUSE`
- [x] 2.2 Prepare the next line while the current one plays, so pauses do not grow
- [x] 2.3 Check `voice.sh stop-requested` before each line; `--stop` ends a pause too
- [x] 2.4 `--again` repeats a slow reading with its pacing (a `last-reading.txt.slow` stamp beside the last reading)
- [x] 1.3 `[new: several words]`: the term is said word by word, slower (`distinctTerm` in `speak.ts`, tests in `text.test.ts`)
- [x] 2.5 `scripts/offline-check.sh`: a slow-reading line with a one-word and a several-word new term

## 3. Skills

- [x] 3.1 `skills/spell/slow.md`: how to prepare a slow reading (split long sentences, `[hard]` at most about one line in three, `[new]` before a new term, slow reading only)
- [x] 3.2 `skills/spell/slow.md`: paragraph-by-paragraph reading
- [x] 3.3 `skills/adjutant-online/SKILL.md`: in voice mode, the paragraph commands are answers to the reading, not new requests
- [x] 3.4 Install from main (`scripts/install-skills.sh`)
- [x] 3.5 The owner tries both by voice. Slow reading was tried on 2026-12-10: the beep after hard lines was removed, and several-word terms said word by word were accepted. **Paragraph by paragraph was NOT tried: skipped by the owner's decision** (2026-12-10, about 02:05 Kyiv: "skip the rest of the checks and just go ahead with committing the change and archiving it"). This box is ticked only so the change can be archived.
- [x] 3.6 `skills/spell/SKILL.md` and `core.md`: the `slowly` parameter for `/spell`
- [x] 3.7 `skills/adjutant-online/SKILL.md`: stay silent and write one line on screen for a phrase addressed to someone else
- [x] 3.8 `skills/adjutant-online/SKILL.md` and `skills/spell/narrate.md`: correct a false spoken line aloud at once, before retrying
