## MODIFIED Requirements

### Requirement: `spell` rewords for the ear, then speaks
When a message starts with the word `spell`, the text after it SHALL be made speakable and reworded by the clear-speech card, as `/spell` does on the laptop, and then sent to the speaker. With nothing after the word, the previous assistant reply in the chat SHALL be the text. The reply SHALL show the spoken wording as well as the player.

#### Scenario: Spell a given sentence
- **WHEN** the owner sends `spell Task lint failed with exit code 9.`
- **THEN** the spoken text is the card's rewording ("Code check task failed. Exit code number nine.") and the reply shows that wording

#### Scenario: Spell the last reply
- **WHEN** the owner sends `spell` alone after an answer of three paragraphs
- **THEN** that answer is made speakable, reworded and spoken
