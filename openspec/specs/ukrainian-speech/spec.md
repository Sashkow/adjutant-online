# ukrainian-speech Specification

## Purpose
The speaker reads Ukrainian text in a Ukrainian voice: English words inside keep the English voice, stress is marked from a dictionary, numbers are spelled out in Ukrainian, and Ukrainian notifications are spoken as written.

## Requirements

### Requirement: Ukrainian text is spoken in Ukrainian
The speaker SHALL speak a sentence that contains Cyrillic letters with the Ukrainian voice, and SHALL NOT translate it.

#### Scenario: A Ukrainian sentence
- **WHEN** the text is "Усі тести пройдено."
- **THEN** it is spoken in Ukrainian with the Adjutant effect

#### Scenario: An English sentence
- **WHEN** the text has no Cyrillic letters
- **THEN** it is spoken by the English voice exactly as before this change

### Requirement: English words inside Ukrainian keep the English voice
The speaker SHALL speak words written in Latin letters inside a Ukrainian sentence with the English voice.

#### Scenario: A file name in a Ukrainian sentence
- **WHEN** the text is "Я оновив файл say.js."
- **THEN** "say.js" is spoken by the English voice and the rest by the Ukrainian voice

### Requirement: Stress is marked from a dictionary
The speaker SHALL mark the stress of each Ukrainian word found in its dictionary before synthesis, and SHALL keep a stress mark that the text already carries.

#### Scenario: A known word
- **WHEN** the text contains "доступ"
- **THEN** the model receives it with the stress on the first vowel

#### Scenario: A word marked by the author
- **WHEN** the text contains "замо́к"
- **THEN** the mark is left where the author put it

### Requirement: Numbers are spelled out in Ukrainian
The speaker SHALL spell digits inside a Ukrainian sentence as Ukrainian words.

#### Scenario: A count
- **WHEN** the text is "Знайдено 3 помилки."
- **THEN** "3" is spoken as "три"

### Requirement: Ukrainian notifications are not reworded
The notification speaker SHALL speak a notification that contains Cyrillic letters as written, without a model call.

#### Scenario: A Ukrainian end-of-turn message
- **WHEN** the opening sentence of the message is Ukrainian
- **THEN** that sentence is spoken unchanged

### Requirement: Ukrainian words inside English move to the Adjutant's own voice
In a sentence that is mostly English, the command-line speaker SHALL say each Ukrainian stretch with the first of these it has: her English voice with the spelling learned in the training sessions, if the recogniser understood that spelling with her effect on; her recording of the stretch in her timbre, converted from the Ukrainian voice (kNN-VC, "kneighbour voice"); the Ukrainian voice. `ADJUTANT_UKRAINIAN_WORDS=off` SHALL turn this off.

#### Scenario: The learned spelling was understood
- **WHEN** the recogniser heard «Україна» in her English voice's spelling of «Украї́на»
- **THEN** her English voice says it, with no Ukrainian voice and no recording

#### Scenario: The learned spelling was not understood
- **WHEN** the recogniser heard "Love you!" for «Льві́в»
- **THEN** her recording of «Льві́в» is used

#### Scenario: A Ukrainian sentence
- **WHEN** the sentence is mostly Ukrainian
- **THEN** it is spoken by the Ukrainian voice as before, and nothing is queued

### Requirement: Better versions are made after the line
When the speaker uses the Ukrainian voice for a stretch inside English, it SHALL queue the stretch, and after the line has played it SHALL make the recording and check the learned spelling in the background. A line kept from before SHALL NOT be reused once one of its Ukrainian words has a new version.

#### Scenario: First time a city is named
- **WHEN** the speaker says "Supply convoys from Ки́їв are on schedule." and has nothing for «Ки́їв»
- **THEN** the Ukrainian voice says «Ки́їв», and after the line a recording of it in her voice is made and her learned English spelling is checked
