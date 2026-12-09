# slow-reading Specification

## Purpose
How a reading asked for "slowly" is spoken: one short sentence at a time, a longer pause after hard parts (no beep), the paragraph blip before a new term, and a several-word new term said word by word. Slow reading only; asked for by the owner on 2026-12-10.
## Requirements
### Requirement: A slow reading is spoken one short sentence at a time
When the owner asks for something to be read "slowly" or "more slowly", the system SHALL speak it one short sentence at a time, with a pause after each one that is longer than in an ordinary reading. It SHALL split a long written sentence into short spoken sentences for the reading only, and SHALL NOT change the written text.

#### Scenario: A long sentence
- **WHEN** the owner asks to hear, slowly, a paragraph with a 40-word sentence
- **THEN** that sentence is spoken as several short sentences, each followed by a pause of about 2.5 seconds, and the paragraph on screen is unchanged

### Requirement: A hard part gets a longer pause and no beep
In a slow reading the system SHALL follow a hard part (a hard concept, a word that is hard to say or hear, or a long, hard sentence) with a longer pause than an ordinary sentence. It SHALL NOT sound a beep after a hard part or after an ordinary sentence (the owner's choice after hearing it, 2026-12-10: "remove the beep after the hard line").

#### Scenario: A hard sentence
- **WHEN** a slow reading reaches a long sentence about how splicing chooses exons
- **THEN** that sentence is followed by a pause of about 7 seconds and no beep, and the plain sentences before it by a pause of about 2.5 seconds and no beep

#### Scenario: A hard line at the end of a paragraph
- **WHEN** the last sentence of a paragraph is a hard part
- **THEN** the usual paragraph blip opens the next paragraph, after the long pause

### Requirement: The paragraph blip comes before a new term
In a slow reading the system SHALL sound the paragraph blip immediately before a term that is new, not widely known, or one the owner is not expected to know, on its first use, so that he pays attention to it. It SHALL NOT sound this beep in ordinary speech or narration (the owner's answer, 2026-12-10: "Only in slow reading.").

#### Scenario: A new term in a slow reading
- **WHEN** a slow reading reaches "isoform switching" for the first time
- **THEN** the paragraph blip sounds just before the words "isoform switching"

#### Scenario: The same term in an ordinary reading
- **WHEN** an ordinary reading mentions "isoform switching"
- **THEN** no beep sounds before it

### Requirement: A new term of several words is said word by word
In a slow reading the system SHALL say a new term of several words so that each word is heard: word by word, a little slower than the rest, with a short silence between the words, after the beep before the term. It SHALL NOT run the words of such a term together (the owner, 2026-12-10, about 01:55 Kyiv, on "nuclear norm minimization": "you read it almost like a single word and I want you to read it as more distinctly").

#### Scenario: Nuclear norm minimization
- **WHEN** a slow reading reaches "Imputation uses nuclear norm minimization." with the term marked as new
- **THEN** the beep sounds after "Imputation uses", and "nuclear", "norm" and "minimization" follow with a silence of about a quarter to half a second between each

### Requirement: Stop, repeat and interruptions work in a slow reading
A slow reading SHALL stop on a spoken or typed stop, including during a pause. `/respell` SHALL repeat it with the same pacing and beeps. A notification SHALL interrupt it as it interrupts an ordinary reading.

#### Scenario: Stop during a pause
- **WHEN** the owner says "stop" during the pause after a hard line
- **THEN** no further line is spoken

### Requirement: Outside voice mode, slow reading is a parameter of /spell
Outside voice mode, the system SHALL read slowly when `/spell` is given a request to read slowly as a parameter, and SHALL NOT read slowly otherwise.

#### Scenario: /spell slowly
- **WHEN** the owner types `/spell slowly`
- **THEN** the last reply is read as a slow reading

#### Scenario: Plain /spell
- **WHEN** the owner types `/spell`
- **THEN** the last reply is read at the usual pace, with no beep before new terms

