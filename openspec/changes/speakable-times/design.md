## Context

After `speakable-numbers`, spoken English text goes through `prepareSpeech = speakPaths → speakNumbers`. That change deliberately leaves shapes with colons and date dashes (`14:30`, `2026-12-01`, `00:03:12`) alone, so this step can go between the two:

```
 prepareSpeech = speakPaths → speakTimes → speakNumbers
```

**Her lines about time** (transcribed from `sc1-sounds/SD/campaign`, 2026-12-01):

| Line | Written | She says |
|---|---|---|
| t2b02 | 0658 | "Distress beacon activated at oh six fifty-eight." |
| t3b05 | 1220 | "Distress beacon activated at twelve twenty." |
| t3m00–t3m21 | 10 / 5 / 1 minutes | "Ten minutes until dropship arrival." "One minute until…" |
| t4m50, t4m60 | 10 / 5 seconds | "Ten seconds to detonation." |
| t8b00 | | "As of two hours ago, …" |

She never says a calendar date in SC1 or Brood War. Dates are designed in her register: briefing-style and relative where she can be ("as of two hours ago").

## Goals / Non-Goals

**Goals:**
- Clock times in her 24-hour pair form, with "oh" for a leading zero.
- Dates that are short to say and hard to mishear: relative words first, then day-first cardinals ("fourteen December"), without ordinals ("fourteenth" against "fortieth" blurs in this voice).
- Durations in plain units, matching her countdowns.
- Deterministic, given `now`: the same text and date always give the same words.

**Non-Goals:**
- Weekday names ("on Monday") for dates within a week. These could come later if wanted.
- Time zone conversion. A written zone is named, never converted, and none is added.
- Changing what a countdown says. The clear-speech frame "[time] until [event]" already covers it.
- Ukrainian.

## Decisions

### 1. Clock time

| Hour part | Minute part |
|---|---|
| `00` → "zero" (as in "zero hundred", "zero zero thirty") | `00` → "hundred" |
| `01`–`09` → "oh one" … "oh nine" | `01`–`09` → "oh one" … "oh nine" |
| `10`–`23` → cardinal | `10`–`59` → cardinal |

So: `06:58` "oh six fifty-eight", `09:05` "oh nine oh five", `12:20` "twelve twenty", `14:00` "fourteen hundred", `00:00` "zero hundred", `00:30` "zero zero thirty". A single-digit hour written `6:58` reads as `06:58`. The seconds of a clock time are dropped. This is the only place where 0 is "oh": "at" or a date normally comes before it, and it is her own form.

**Recognised as a clock time:** `H:MM` or `HH:MM` (optionally `:SS`) that is a valid time and is not in a duration context (decision 4); `H(:MM) am/pm` in any case and spacing, converted to 24 hours (`12 am` is `00`); a bare `HHMM` only right after "at", 0000–2359, optionally followed by "hours", which is kept. "Noon" and "midnight" are left as words; the clear-speech rule turns them into "twelve hundred" and "zero hundred".

### 2. Time zones

A zone written after a clock time is always spoken, never dropped (the user's choice, 2026-12-01). No zone is added when none is written.

- `UTC`, `GMT`, `Z` → "universal time".
- Local abbreviations, from a fixed table, are said by their full names: `EET`/`EEST` "Eastern European time" / "Eastern European summer time", `CET`/`CEST` "Central European time" / "… summer time", `WET`, `BST` "British summer time", `EST`/`EDT` "Eastern time", `CST`/`CDT` "Central time", `MST`/`MDT` "Mountain time", `PST`/`PDT` "Pacific time", `JST` "Japan time", `IST` "India time". An abbreviation not in the table is spelled as letters: "A B C time".
- IANA names: the city, split into words, plus "time": `Europe/Kyiv` "Kyiv time", `America/New_York` "New York time". These have no extension and no leading anchor, so the path step leaves them alone.
- Offsets: `+02:00`, `+0200`, `+2` → "universal time plus two"; `-05:30` → "universal time minus five thirty"; `+00:00` → "universal time".

*Alternative considered:* "zulu" for UTC. It's very much her style, but a listener may not know it. *Dropping local zones* was the first draft. It was rejected, because a zone someone wrote down carries meaning.

### 3. Dates

**Recognised:** ISO `YYYY-MM-DD` (and with `T…` time); `D Month YYYY`, `Month D, YYYY`, `Month D`, `D Mon` (English month names and three-letter abbreviations); `DD.MM.YYYY` (day first); slashed `M/D/YYYY` (day first when the first number is over 12); slashed `M/D` without a year only in a date context (after `on`, `since`, `until`, `by`, `due`, or next to a clock time), so "3/5 passed" stays a ratio for the number step.

**Said:** compared with `now` (local date):
- the same day → "today", the day before → "yesterday", the day after → "tomorrow";
- otherwise "`<day cardinal>` `<Month>`", plus ", `<year>`" when the year is not the current one: "fourteen December", "one March, twenty twenty-seven".

A date with a time: "today at fourteen thirty", "fourteen December at oh nine hundred". The word "at" is added only when the text did not already have one. A month with a year only (`December 2026`) is "December twenty twenty-six".

*Alternatives considered:* "December fourteenth" (American, but it needs ordinals), and "the fourteenth of December" (longer). Day-first cardinals are how military briefings say dates and the shortest form.

### 4. Durations

A colon shape is a duration, not a clock time, when it follows `took`, `elapsed`, `in`, `for`, `after`, `duration`, `runtime` or `uptime`, or when it starts with `00:`, or when it has three parts with an hour over 23. `H:MM:SS` → "one hour, three minutes, twelve seconds". `MM:SS` in a duration context → "three minutes twelve seconds". Zero parts are left out. Compact forms `1h 23m`, `1h23m4s`, `1m30s`, `2d 4h` → the same words. A plain number with a unit (`90s`) is already handled by the number step.

### 5. `now`

`speakTimes(text, { now })` takes the date. `prepareSpeech` passes `new Date()` from both callers, and tests pass a fixed date. A notification that is spoken later than it was written (queued) uses the speaking time. That is acceptable: "today" is still right in practice.

### 6. Clear-speech rule

- Word list: "noon" → "twelve hundred", "midnight" → "zero hundred" (replacing "twelve o'clock" and "twelve at night").
- Repair C: the clock form, "oh" only in times, relative dates and the day-first form, durations in units.
- The existing example "leaves from platform number six at twelve o'clock" becomes "… at twelve hundred". Add examples: "Deploy at 2:30 PM" → "Deployment at fourteen thirty.", "Last run: 2026-11-30 09:05" → "Last run yesterday at oh nine oh five." (against a 2026-12-01 `now`), "Took 00:03:12" → "Duration: three minutes twelve seconds."
- Update `skills/spell/clear-speech-card.md` to match.

## Risks / Trade-offs

- [`M/D` against `D/M` in slashed dates] → Month first unless the first number is over 12. Dotted dates are always day first. ISO is unambiguous. Tests pin the cases.
- [A clock reading against a duration: "finished 3:12"] → Without a duration word, `3:12` is a clock time ("oh three twelve"). The model layer has context and fixes most of these.
- [Relative words against a stale `now`] → `now` is the moment of speaking, which is when the listener hears it.
- [Military times may sound odd for everyday times ("fourteen thirty")] → This is the user's choice and her own form. Listen in task 5.2.

## Open Questions

- Should dates within the coming or past week use the weekday ("on Monday")? It is left out of this change.
