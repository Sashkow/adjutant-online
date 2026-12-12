# scientific-frames Specification

## Purpose
Fixed sentence frames that make scientific findings, measurements and comparisons easier to follow when spoken by the Adjutant voice.
## Requirements
### Requirement: Scientific frames are taken from the Adjutant's own sentence structures
The speech rules SHALL offer sentence frames for spoken scientific text, each modelled on the structure of a line the Adjutant says in the original game, and each recorded together with that source line.

#### Scenario: A frame can be traced
- **WHEN** a reader of the style reference looks up a scientific frame
- **THEN** the reference shows the original line whose structure it follows

#### Scenario: No fitting line
- **WHEN** none of her lines has a structure that fits a function of scientific text
- **THEN** that function has no frame, and the sentence is spoken in plain wording

### Requirement: The frames cover the statements a scientific report makes
The speech rules SHALL give frames, where her lines allow, for a finding, an inference, a condition, a comparison, a limit or a missing result, a number with its unit, and a decision left to the listener, with at most two frames for each.

#### Scenario: A finding and an inference in one answer
- **WHEN** a spoken answer contains a measured result and a conclusion drawn from it
- **THEN** the two can be spoken with different frames, so the listener hears which is which

### Requirement: A frame never changes what the sentence claims
A scientific frame SHALL add no fact and SHALL NOT make a statement sound more or less certain than it is; each frame is listed with the kind of statement it may carry (measured, inferred, or not known).

#### Scenario: An inference
- **WHEN** the sentence reports something inferred and not measured
- **THEN** only a frame listed for inferences is used with it

#### Scenario: A result that does not exist
- **WHEN** the sentence says that a test was not run
- **THEN** the frame does not suggest that a result was obtained

### Requirement: The frames are used sparingly
The speech rules SHALL state that a scientific frame is used where it helps the listener tell the kind of statement, and not on every sentence.

#### Scenario: A paragraph read aloud
- **WHEN** a paragraph of an article is read aloud word for word
- **THEN** no frame is added, because the text is the author's

