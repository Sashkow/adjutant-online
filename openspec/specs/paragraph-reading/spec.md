# paragraph-reading Specification

## Purpose
Reading a document one paragraph at a time: each paragraph announced, read and followed by "Shall I continue?", the spoken commands that move through it, and the paragraph shown on screen with notes. Asked for by the owner on 2026-12-10.
## Requirements
### Requirement: A document is read one paragraph at a time
When the owner asks for a document to be read "paragraph by paragraph", the system SHALL announce each paragraph by its number ("Paragraph three."), read it, end with "Shall I continue?", and wait for the owner's answer before reading on.

#### Scenario: The first paragraph
- **WHEN** the owner says "read the methods section paragraph by paragraph"
- **THEN** the system says "Paragraph one.", reads the first paragraph, says "Shall I continue?" and waits

### Requirement: Spoken commands move through the paragraphs
After a paragraph, the system SHALL read the next paragraph on "continue" or "next". On "repeat" or "again" it SHALL re-read the same paragraph word for word. On "the first half" it SHALL read the first half of the paragraph's sentences. On "read the rest" it SHALL read on to the end without stopping. On a question about the paragraph, it SHALL answer and keep its place.

#### Scenario: Repeat
- **WHEN** the owner says "again" after paragraph four
- **THEN** paragraph four is read again with the same words, and the system waits again

#### Scenario: A question keeps the place
- **WHEN** the owner asks "what does FPKM mean?" after paragraph two
- **THEN** the system answers, and the next "continue" reads paragraph three

#### Scenario: Read the rest
- **WHEN** the owner says "read the rest" after paragraph five of nine
- **THEN** paragraphs six to nine are read in one reading, with no "Shall I continue?" between them

### Requirement: The paragraph is shown on screen with notes
Before a paragraph is spoken, the system SHALL show its written text on screen, followed by any notes about it: what is out of date, and what contradicts the source. Notes SHALL be written and not spoken unless the owner asks.

#### Scenario: An outdated figure
- **WHEN** a paragraph cites a figure that the newer source changes
- **THEN** the screen shows the paragraph and a note naming the newer figure, and the speech reads only the paragraph

### Requirement: Paragraph reading combines with slow reading
When the owner asks for both, each paragraph SHALL be read as a slow reading.

#### Scenario: Both
- **WHEN** the owner says "read it paragraph by paragraph, slowly"
- **THEN** each paragraph is spoken in short sentences, with the longer pause after hard parts and the beep before new terms, and ends with "Shall I continue?"

