## ADDED Requirements

### Requirement: Clock times are said as 24-hour military time
Before English text is synthesised, and before the number step, the system SHALL say a clock time as 24-hour time in pairs: the hour as "zero" for 00, "oh" and the digit for 01–09, and a number for 10–23; the minutes as "hundred" for 00, "oh" and the digit for 01–09, and a number for 10–59. It SHALL convert 12-hour times with am or pm, drop seconds from a clock time, and treat a bare four-digit number as a time only right after "at" when it is a valid time from 0000 to 2359.

#### Scenario: Her own lines
- **WHEN** the text is "Distress beacon activated at 0658." or "Distress beacon activated at 12:20."
- **THEN** the voice is given "Distress beacon activated at oh six fifty-eight." or "Distress beacon activated at twelve twenty."

#### Scenario: Whole hours and midnight
- **WHEN** the text contains `14:00`, `00:00` or `09:05`
- **THEN** they are spoken as "fourteen hundred", "zero hundred" and "oh nine oh five"

#### Scenario: 12-hour time
- **WHEN** the text is "Deploy at 2:30 PM."
- **THEN** the voice is given "Deploy at fourteen thirty."

#### Scenario: A four-digit number not after "at"
- **WHEN** the text is "Issue 1220 closed."
- **THEN** the times step leaves `1220` for the number step

### Requirement: A written time zone is spoken by name
When a time zone is written after a clock time, the system SHALL speak it and SHALL NOT drop it. UTC, GMT and `Z` SHALL be said as "universal time". A known local abbreviation SHALL be said by its full name, an unknown one as its letters followed by "time", an IANA zone as its city followed by "time", and a numeric offset as "universal time plus" or "minus" the hours (and minutes, if any). The system SHALL NOT add a zone when none is written.

#### Scenario: Universal time
- **WHEN** the text contains `14:30 UTC`
- **THEN** it is spoken as "fourteen thirty universal time"

#### Scenario: Local abbreviation
- **WHEN** the text contains `14:30 EET`
- **THEN** it is spoken as "fourteen thirty Eastern European time"

#### Scenario: IANA zone
- **WHEN** the text contains `14:30 Europe/Kyiv`
- **THEN** it is spoken as "fourteen thirty Kyiv time"

#### Scenario: Offset
- **WHEN** the text contains `14:30+02:00` or `14:30 -05:30`
- **THEN** they are spoken as "fourteen thirty universal time plus two" and "fourteen thirty universal time minus five thirty"

#### Scenario: No zone written
- **WHEN** the text contains `14:30` with no zone
- **THEN** it is spoken as "fourteen thirty", with no zone added

### Requirement: Dates are said relative to today, otherwise day first
The system SHALL say a date that is the current, previous or next day as "today", "yesterday" or "tomorrow". It SHALL say any other date as the day as a plain number followed by the month name, and add the year only when it is not the current year. A date with a clock time SHALL be joined with "at".

#### Scenario: Today with a time
- **WHEN** the current date is 2026-12-01 and the text contains `2026-12-01T14:30:00Z`
- **THEN** it is spoken as "today at fourteen thirty universal time"

#### Scenario: Yesterday
- **WHEN** the current date is 2026-12-01 and the text is "Last run: 2026-11-30 09:05."
- **THEN** the voice is given "Last run: yesterday at oh nine oh five."

#### Scenario: Same year
- **WHEN** the current date is 2026-12-01 and the text contains `Dec 14` or `2026-12-14`
- **THEN** it is spoken as "fourteen December"

#### Scenario: Other year
- **WHEN** the current date is 2026-12-01 and the text contains `March 1, 2027`
- **THEN** it is spoken as "one March, twenty twenty-seven"

#### Scenario: A slashed pair that is not a date
- **WHEN** the text is "3/5 passed."
- **THEN** the times step leaves it for the number step, which says "three of five passed"

### Requirement: Durations are said in units
The system SHALL say a colon reading as a duration when it follows "took", "elapsed", "in", "for", "after", "duration", "runtime" or "uptime", starts with `00:`, or has three parts with an hour over 23. It SHALL say it, and compact forms such as `1h 23m` and `1m30s`, as hours, minutes and seconds in words, leaving out zero parts.

#### Scenario: A build time
- **WHEN** the text is "Build took 00:03:12."
- **THEN** the voice is given "Build took three minutes twelve seconds."

#### Scenario: Compact form
- **WHEN** the text contains `1h 23m`
- **THEN** it is spoken as "one hour twenty-three minutes"

### Requirement: The rewording rules use her time manner
The clear-speech rules SHALL say "noon" as "twelve hundred" and "midnight" as "zero hundred", and SHALL tell the model to write clock times, dates and durations as in this capability.

#### Scenario: Rewording a time
- **WHEN** rewording is on and a notification says "The backup runs at noon."
- **THEN** the reworded text says "twelve hundred"

### Requirement: Times are handled offline and in every speaker
The times step SHALL run without network access in the Node speaker, the browser page and the phone build, using the speaker's own clock for the current date. It SHALL NOT change the text that is saved or shown, and it SHALL leave Ukrainian (Cyrillic) sentences unchanged.

#### Scenario: Offline
- **WHEN** `scripts/offline-check.sh` speaks a sentence with a time and a date with the network off
- **THEN** they are spoken in words
