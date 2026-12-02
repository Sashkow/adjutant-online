## Why

Agents write times and dates the way machines print them: `14:30`, `2:30 PM`, `2026-12-01T14:30:00Z`, `00:03:12`. Espeak reads `2026-12-01` as "two thousand twenty-six minus twelve minus one". The Adjutant has her own way of saying time. In SC1 she says "Distress beacon activated at oh six fifty-eight" and "at twelve twenty" (24-hour, in pairs), "Ten minutes until dropship arrival", and "As of two hours ago" (relative time). Speech should follow her: military clock time, relative dates where possible, and durations in plain units. This builds on `speakable-numbers`, which supplies the number words.

## What Changes

- Clock times are said as 24-hour military time in pairs: `06:58` is "oh six fifty-eight", `12:20` is "twelve twenty", `14:00` is "fourteen hundred", `00:00` is "zero hundred". 12-hour times are converted: `2:30 PM` is "fourteen thirty". "Oh" stands for zero only here, in the hour or the minutes. Seconds are dropped from clock times.
- A bare four-digit number is a clock time only after "at" and when it is a valid time (`at 0658`).
- Time zones are kept when the text mentions one, said by name rather than as letters. UTC, GMT and `Z` are said as "universal time", `EET` as "Eastern European time", `Europe/Kyiv` as "Kyiv time", and an offset like `+02:00` as "universal time plus two". A time with no zone gets none added.
- Dates are said relative to today when they are today, yesterday or tomorrow. Otherwise the day comes first, as a plain number: "fourteen December". The year is added only when it is not this year: "fourteen December, twenty twenty-seven". A date and time together become "today at fourteen thirty".
- Durations become units: `00:03:12` after "took", "elapsed", "in", "for" or "after", or when it starts with `00:`, is "three minutes twelve seconds". So are compact forms like `1h 23m`, `1m30s`.
- The clear-speech word list changes "noon" to "twelve hundred" and "midnight" to "zero hundred". Repair C gets the time and date rules.

## Capabilities

### New Capabilities
- `speakable-times`: how clock times, dates, date-times, time zones and durations in spoken English text are said in the Adjutant's manner, and the times step's place before the number step.

### Modified Capabilities
<!-- None. speakable-numbers already leaves colon and dash shapes to this step. -->

## Impact

- `src/tts/text.ts`: a new pure function `speakTimes(text, { now })`, placed in `prepareSpeech` between paths and numbers, with unit tests on a fixed `now`.
- `src/tts/client.ts`, `src/node/speak.ts`: pass the current date (all speakers have a clock, so this works offline).
- `skills/clear-speech/SKILL.md` (word list and repair C), `skills/spell/clear-speech-card.md`, the extension's copy.
- `scripts/offline-check.sh`: a sentence with a time and a date.
- Depends on `speakable-numbers` (number words, `prepareSpeech`). Ukrainian sentences are left unchanged.
