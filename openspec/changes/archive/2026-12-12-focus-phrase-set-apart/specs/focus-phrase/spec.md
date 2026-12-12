## ADDED Requirements

### Requirement: A communicative focus can be marked in a spoken sentence
The system SHALL let the writer of a spoken line mark one communicative focus, a word or a phrase of at most four words, by enclosing it in double square brackets.

#### Scenario: A marked phrase
- **WHEN** a line "The [[outside data]] do not prefer either one." is sent to the speaker
- **THEN** the speaker treats "outside data" as the communicative focus of that sentence
- **AND** the brackets are not spoken

#### Scenario: No mark
- **WHEN** a sentence has no double square brackets
- **THEN** it is spoken exactly as it was before this change

### Requirement: The communicative focus is spoken apart from the other words
The system SHALL speak a marked communicative focus with a short silence before it and a short silence after it, and SHALL NOT break the focus phrase itself.

#### Scenario: Focus in the middle of a sentence
- **WHEN** the sentence "The [[outside data]] do not prefer either one." is spoken
- **THEN** there is an audible pause between "The" and "outside", and between "data" and "do"
- **AND** "outside data" is spoken as one unbroken phrase

#### Scenario: Focus at the end of a sentence
- **WHEN** the focus is the last words of the sentence
- **THEN** there is an audible pause before it, and the usual gap between sentences follows it

#### Scenario: The pauses survive pause tightening
- **WHEN** the speaker shortens the silences inside a sentence
- **THEN** the silences that set the focus apart keep their length

### Requirement: The focus stays rare and well formed
The system SHALL honour at most one focus per sentence and SHALL speak a sentence plainly, with the brackets removed, when it has more than one mark or a mark longer than four words.

#### Scenario: Two marks in one sentence
- **WHEN** a sentence contains two marked phrases
- **THEN** it is spoken without any added pauses, and no bracket is spoken

#### Scenario: A mark that cannot be delivered well
- **WHEN** setting the focus apart would leave a piece too short for the voice to render cleanly
- **THEN** the sentence is spoken plainly

### Requirement: A sentence with a focus is still one sentence
The system SHALL treat a sentence with a focus as one sentence for the gaps between sentences, the lead-in blip, and the place where an interrupted reading resumes.

#### Scenario: Interruption inside a marked sentence
- **WHEN** a reading is interrupted during a sentence that has a focus
- **THEN** the reading resumes from the beginning of that sentence

### Requirement: The repeat keeps the focus
The system SHALL store the mark with the last reading, so that a repeated reading has the same communicative focus, and SHALL NOT show the brackets where the reading is displayed to a person.

#### Scenario: Respell
- **WHEN** the user asks for the last reading again
- **THEN** the same phrase is set apart as in the first reading

### Requirement: The writer is told when to mark a focus
The speech skills SHALL state that a communicative focus is marked only where the sentence turns on one word or phrase (a contrast, a negation, a new term, the answer to the question asked), in at most about one sentence in three, in English and in Ukrainian.

#### Scenario: An answer that turns on one phrase
- **WHEN** the spoken answer is "The outside data do not prefer either one." and the listener asked which method the RNA-seq study favours
- **THEN** the writer marks one focus in it

#### Scenario: A plain milestone line
- **WHEN** the line is a routine progress report with no contrast or new term
- **THEN** the writer marks nothing
