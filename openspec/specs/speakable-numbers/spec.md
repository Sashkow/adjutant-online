# speakable-numbers

## Requirements

### Requirement: Numbers are spoken as words chosen by context
Before English text is synthesised, the system SHALL replace every number left in it after the path step (and, once it exists, the times step) with words. It SHALL choose the reading from the number's shape and its neighbouring words, using the first rule that matches: commit hash, letter-and-digit code, letter code with a dash, version, leading zero, long ID after a label, year, ratio, simple fraction, range, ordinal, decimal, ordinary number. No digit SHALL reach the phonemizer in an English sentence.

#### Scenario: Count
- **WHEN** the text is "16 stations reported."
- **THEN** the voice is given "sixteen stations reported."

#### Scenario: Short label
- **WHEN** the text is "Exit code 128."
- **THEN** the voice is given "Exit code one hundred twenty-eight."

#### Scenario: Long ID after a label word
- **WHEN** the text is "Experiment 2273 progressing." or "Port 8080 is open."
- **THEN** the voice is given "Experiment two two seven three progressing." or "Port eight zero eight zero is open."

#### Scenario: Large count
- **WHEN** the text is "Deleted 1,234 files."
- **THEN** the voice is given "Deleted one thousand two hundred thirty-four files."

#### Scenario: Year
- **WHEN** the text is "Released in 2026."
- **THEN** the voice is given "Released in twenty twenty-six."

#### Scenario: Letter code with a dash
- **WHEN** the text contains `T-280`
- **THEN** it is spoken as "T two eighty"

### Requirement: Zero is said as "zero"
The system SHALL say the digit 0 as "zero" in every reading of this capability. "Oh" for zero SHALL be used only in clock times.

#### Scenario: Zero inside a number read digit by digit
- **WHEN** the text contains `port 8080` or `B05`
- **THEN** they are spoken as "port eight zero eight zero" and "B zero five"

#### Scenario: Zero in a decimal
- **WHEN** the text contains `0.25`
- **THEN** it is spoken as "zero point two five"

### Requirement: Codes and hashes are spelled
The system SHALL say a commit hash (7 to 40 hexadecimal characters with at least one digit and one letter) as its first four characters spelled, with letters as capitals and digits as words. It SHALL say other tokens of letters glued to digits with the letters spelled and the digits one at a time.

#### Scenario: Commit hash
- **WHEN** the text is "Merged commit 2f02c3b."
- **THEN** the voice is given "Merged commit two F zero two."

#### Scenario: Letter and digit code
- **WHEN** the text contains `MP3` or `H264`
- **THEN** they are spoken as "M P three" and "H two six four"

### Requirement: Decimals, versions, units and signs have their spoken form
The system SHALL say a decimal with "point" and the digits after it one at a time; a version with "point" between parts and "version" when written with `v`; a percentage with "percent"; a known unit by its full name, singular after exactly one; money in `$`, `€`, `£` as dollars, euros, pounds; a negative number with "minus"; an ordinal as an ordinal word; a range of two integers with "to"; a ratio with "of"; and a fraction with denominator 2, 3 or 4 as halves, thirds or quarters.

#### Scenario: Decimal and unit
- **WHEN** the text is "Build took 3.5s, then 250ms."
- **THEN** the voice is given "Build took three point five seconds, then two hundred fifty milliseconds."

#### Scenario: Version
- **WHEN** the text contains `v1.2.10`
- **THEN** it is spoken as "version one point two point ten"

#### Scenario: Percent and money
- **WHEN** the text contains `87%` or `$5`
- **THEN** they are spoken as "eighty-seven percent" and "five dollars"

#### Scenario: Ratio, fraction, range, ordinal
- **WHEN** the text contains `3/5 passed`, `1/2`, `3-5` or `22nd`
- **THEN** they are spoken as "three of five passed", "one half", "three to five" and "twenty-second"

### Requirement: The rewording rules write numbers as words
The clear-speech rules SHALL tell the model to write every number as the words she would say, by the same context rules, with "zero" for 0. They SHALL keep the existing label repair ("exit code number nine"), and leave out a commit hash when the sentence already says what the commit is.

#### Scenario: Rewording a notification with numbers
- **WHEN** rewording is on and a notification says "Deleted 1,234 files on port 8080."
- **THEN** the reworded text contains no digits and says "one thousand two hundred thirty-four" and "eight zero eight zero"

#### Scenario: Rewording failed
- **WHEN** rewording is off or its reply is rejected
- **THEN** the backstop's words are spoken instead of the digits

### Requirement: Numbers are handled offline and in every speaker
The number step SHALL run without network access in the Node speaker, the browser page and the phone build. It SHALL NOT change the text that is saved or shown, and it SHALL leave Ukrainian (Cyrillic) sentences unchanged.

#### Scenario: Offline
- **WHEN** `scripts/offline-check.sh` speaks a sentence with numbers with the network off
- **THEN** the numbers are spoken as words

#### Scenario: Saved notification text
- **WHEN** a notification with numbers is spoken
- **THEN** its `recent-notifications/*.txt` file still contains the original digits
