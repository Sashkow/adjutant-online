## 1. Clock times and zones

- [ ] 1.1 In `src/tts/text.ts`, add `clockTime(h, m)` with the hour and minute rules from design decision 1 ("oh" only here)
- [ ] 1.2 Recognise `H:MM`, `HH:MM(:SS)`, am/pm forms and `at HHMM (hours)`; drop seconds; handle zones and offsets (decision 2)
- [ ] 1.3 Unit tests: `06:58`, `0658` after "at", `12:20`, `14:00`, `00:00`, `00:30`, `09:05`, `6:58`, `2:30 PM`, `12 am`, `14:30 UTC`, `14:30 EET`, `14:30 XYZ` (spelled), `14:30 Europe/Kyiv`, `14:30+02:00`, `14:30 -05:30`, `14:30` (no zone added), "Issue 1220" untouched

## 2. Dates

- [ ] 2.1 Recognise ISO dates and date-times, month-name forms, dotted day-first, slashed with year, and slashed without a year only in a date context
- [ ] 2.2 Say them against `now`: today, yesterday, tomorrow, otherwise day-first with the year only when it differs; join a time with "at" unless the text already has one
- [ ] 2.3 Unit tests on a fixed `now` of 2026-12-01: every date scenario in `specs/speakable-times/spec.md`, `13/1/2027` (day first), `01.12.2026`, `December 2026`, "3/5 passed" untouched

## 3. Durations

- [ ] 3.1 Recognise duration context, colon durations and compact forms (decision 4), and say them in units with zero parts left out
- [ ] 3.2 Unit tests: "took 00:03:12", "elapsed 1:02:00", "in 3:12", `1h 23m`, `1h23m4s`, `1m30s`, `2d 4h`, and "finished 3:12" (a clock time)

## 4. Wire it in and reword

- [ ] 4.1 Add `speakTimes` to `prepareSpeech` between paths and numbers, and pass `now` from `src/tts/client.ts` and `src/node/speak.ts`
- [ ] 4.2 In `skills/clear-speech/SKILL.md`, change "noon" and "midnight" in the word list, extend repair C with times, dates and durations, and update the platform example and add the examples from design decision 6
- [ ] 4.3 Update `skills/spell/clear-speech-card.md` and rebuild the extension's copy (`npm run build:vscode`)

## 5. Verify

- [ ] 5.1 Add a sentence with a time and a date to `scripts/offline-check.sh` and run it with the network off
- [ ] 5.2 Speak "Distress beacon activated at 0658. Deploy at 2:30 PM. Last run: 2026-11-30 09:05. Build took 00:03:12." and check by ear
- [ ] 5.3 Run the full test suite and the builds (`npm test`, `npm run build:cli`, `npm run build:vscode`, page build)
