## ADDED Requirements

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
