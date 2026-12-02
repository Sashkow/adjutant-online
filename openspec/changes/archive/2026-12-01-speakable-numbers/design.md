## Context

Spoken English text goes through the steps that the speakable-paths change set up:

```
 notification / spell reading
        │
        ▼
 clear-speech rules (model; repair C "Number or time")
        │
        ▼
 client.ts / node/speak.ts:  checkText → speakPaths → splitParagraphs
        ▼
 piper.ts: respell(clause) → espeak → Piper
```

Digits pass through untouched until espeak reads them its own way, with no idea of context. The clear-speech rules only add a label ("gate number nine"). They don't say how the digits are read, and when rewording is off nothing happens at all.

**How she says numbers.** All 93 Adjutant campaign lines (files `*tad*.wav` under `sc1-sounds/SD/campaign`) were transcribed on 2026-12-01 with faster-whisper `medium.en`, with digit tokens suppressed so the words she says come out:

| Line | Written | She says | Class |
|---|---|---|---|
| t3b02 | 16 stations | "Sixteen outland stations" | count |
| t3m00, t4m50 | 10 minutes / seconds | "Ten minutes until…", "Ten seconds to detonation" | count with unit |
| t7m65 | Sector 4 | "located in sector four" | short label |
| b1m21 | Test subject 23 | "Test subject twenty-three" | short label |
| b1m71 | Experiment 2273 | "Experiment two two seven three" | long ID, one digit at a time |
| t0m00 | T-280 | "The T two eighty" (probably) | letter code, pairs |
| t2b02, t3b05 | 0658, 1220 | "oh six fifty-eight", "twelve twenty" | clock time (the `speakable-times` change) |

## Goals / Non-Goals

**Goals:**
- No digits reach espeak in English text: each number is said in words chosen from its context.
- The readings match her lines where she has an example, and are her plainest register where she has none.
- Zero is "zero", so it can't be heard as a cry ("Oh three tests failed"), as the letter O ("B oh five"), or swallowed by the echo ("one oh nine" heard as "one nine").
- The same pure function runs offline in Node, the page and the phone.

**Non-Goals:**
- Clock times, dates and durations written with colons or dashes (`14:30`, `2026-12-01`, `00:03:12`). These belong to `speakable-times`. This change leaves those shapes alone, so the times step can run before it.
- Roman numerals ("Norad III"), because they can't be told apart from letters reliably.
- Ukrainian numbers, which need grammatical case agreement. Cyrillic sentences are left unchanged, as in the path step.
- Rounding or simplifying ("about twelve hundred"). Every number keeps its value.

## Decisions

### 1. One more step in the pipeline, behind one entry point

`speakNumbers(text): string` lives in `src/tts/text.ts`. A new `prepareSpeech(text, context)` runs the steps in a fixed order, and both callers (`client.ts`, `node/speak.ts`) call it instead of `speakPaths`:

```
 prepareSpeech = speakPaths → (speakTimes, next change) → speakNumbers
```

Paths go first because they contain digits (`img2threejs`, `:52`). Times go before numbers because they are made of numbers. Numbers go last, on whatever digits are left. The 1,000-character limit still applies to the typed text. The longer spoken text is allowed through (each sentence is synthesised on its own), and the path step's `short` fallback stays as it is.

*Alternative considered:* convert inside `respell()`, per clause. That is too late: by then the text is already split at commas, so `1,234` would have been cut in two.

### 2. Reading a number: the first rule that matches

A "number token" is a run of digits with optional `,` thousands groups, a `.` decimal part, a sign, and attached prefixes or suffixes (`$`, `%`, `v`, units, `st/nd/rd/th`). The rules below are checked in order:

| # | Shape / context | Example | Spoken |
|---|---|---|---|
| 1 | Commit hash: 7–40 hex characters with a digit and a letter | `2f02c3b` | "two F zero two" (first four, spelled) |
| 2 | Letters + digits glued (not a path) | `MP3`, `B05`, `H264` | "M P three", "B zero five", "H two six four" |
| 3 | Letter code, dash, 3–4 digits | `T-280`, `F-1650` | "T two eighty", "F sixteen fifty" (pairs, last two together; a lone zero is "zero": `T-208` "T two zero eight") |
| 4 | Version: `v` + number, or two or more dots | `v1.2.10`, `1.2.10` | "version one point two point ten", "one point two point ten" |
| 5 | Leading zero, two or more digits | `007`, `0420` | one digit at a time: "zero zero seven" |
| 6 | 4+ digits after a label word or a capitalised name (not at the start of the sentence) | `experiment 2273`, `port 8080`, `PR 1042`, `Norad 3000` | one digit at a time |
| 7 | 4 digits, 1100–2099, after `in since by from until before after of` | `in 2026`, `since 1998` | "twenty twenty-six", "nineteen ninety-eight" (`2000`–`2009`: "two thousand", "two thousand nine") |
| 8 | Ratio: `a/b` followed by passed/failed/done/complete/of, or with `b > a` | `3/5 passed` | "three of five passed" |
| 9 | Simple fraction with denominator 2, 3 or 4 | `1/2`, `3/4` | "one half", "three quarters" |
| 10 | Range `a-b` / `a–b`, both integers, no spaces | `3-5` | "three to five" |
| 11 | Ordinal | `1st`, `22nd` | "first", "twenty-second" |
| 12 | Decimal | `3.5`, `0.25` | "three point five", "zero point two five" (after the point, digit by digit) |
| 13 | Everything else | `16`, `128`, `1,234` | ordinary words: "sixteen", "one hundred twenty-eight", "one thousand two hundred thirty-four" |

Attached signs and suffixes wrap the reading: `-5` "minus five", `87%` "eighty-seven percent", `$5` "five dollars" (`€` euros, `£` pounds), `1.2k` "one point two thousand". Units come from a small table: `ms` milliseconds, `s`/`sec` seconds, `min` minutes, `h` hours, `KB`/`MB`/`GB`/`TB` kilobytes…, `px` pixels. A unit is singular after exactly 1 ("one second").

There is no "and" in cardinals ("one hundred twenty-eight", American style, matching the voice model). Numbers above 999,999,999,999 are read one digit at a time.

**Label words for rule 6:** a fixed list (`experiment issue ticket port pull request PR build run job process PID ID number no commit test subject sector gate code version release`) plus any capitalised word that is not the first word of the sentence. *Alternative considered:* "4+ digits after any word". This gives "deleted one two three four files", so it was rejected. Rule 13 is the safe default.

*Why short labels are ordinary words:* she says "sector four" and "test subject twenty-three", not "two three". Only from four digits does she switch to one at a time ("two two seven three").

### 3. Zero

The digit 0 is always "zero" in this change. "Oh" in clock times ("oh six fifty-eight") is added by `speakable-times` and nowhere else. Her own time line puts "at" in front of the "oh", so it can't be heard as a cry. Without that context, "oh" was judged too risky in this voice. These were the examples the owner heard on 2026-12-01: "Oh three tests failed", "code B oh five", "line four oh" heard as "forty", "one oh nine" heard as "one nine", "ten oh four" heard as "ten four", "eight oh eight oh" run together, "two point oh" sounding cut off.

### 4. Clear-speech rule

Extend repair **C. Number or time** in `skills/clear-speech/SKILL.md`: write every number as the words she would say, using the table in decision 2, with "zero" for 0. Keep the existing label rule ("gate number nine", "exit code number nine"): the label is about being heard clearly, and the words are about how the number is read. Leave a commit hash out when the sentence already says what the commit is, and otherwise say its first four characters. Add her transcribed lines to `references/adjutant-style.md` as the evidence. Add examples: "Deleted 1,234 files." gives "I have deleted one thousand two hundred thirty-four files." and "Port 8080 is open." gives "Port eight zero eight zero is open." Update `skills/spell/clear-speech-card.md` to match.

## Risks / Trade-offs

- [A count after a capitalised word is read as an ID: "Deleted 1234 Files"] → Only from four digits up, and only when the capitalised word is not the first word of the sentence. Tests pin the common cases. The model layer has context and catches most of them first.
- [Year against count: "in 2026 rows"] → Rule 7 only applies when a word like "in" comes right before the number and the value is 1100–2099. The rare miss reads as a year, which is still intelligible.
- [The hash rule catches a hex-looking word such as `deadbeef1`] → It needs both a digit and a letter, and 7+ characters. Plain words have no digits.
- [Longer spoken text] → Accepted. The limit protects against long input, not long reading. Each sentence is synthesised separately.
- [Fractions against dates: `11/29`] → Until `speakable-times` lands, this reads as "eleven of twenty-nine". That change claims valid dates first.

## Open Questions

- Should a hash spelled out be prefixed with "commit code" when the sentence doesn't say "commit"? The draft says no: the backstop doesn't add words that are not implied by the token.
