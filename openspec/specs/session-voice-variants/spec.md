# session-voice-variants Specification

## Purpose
Small named offsets of the Adjutant voice, so the owner can tell sessions of different projects apart by ear without losing her character.
## Requirements
### Requirement: Variants are offsets of the one voice
The system SHALL offer a small set of named voice variants, each defined as offsets from the default preset in pitch, voice size, metallic doubling and echo, and SHALL NOT change the speaking rate, the pauses or the wording in a variant.

#### Scenario: A variant is rendered
- **WHEN** a sentence is spoken with a variant
- **THEN** it has the same words, pace and pauses as with the default voice
- **AND** it differs only in the settings the variant names

#### Scenario: No variant chosen
- **WHEN** no variant applies
- **THEN** the voice is exactly the default one

### Requirement: A variant is kept only if the owner tells it apart and still hears the Adjutant
The system SHALL include a variant only after the owner has judged, by listening, that it is heard as a different speaker from the default voice and from the other kept variants, and that it is still heard as the Terran Adjutant.

#### Scenario: A variant that is too close
- **WHEN** the owner cannot tell a variant from the default voice
- **THEN** that variant is not kept

#### Scenario: A variant that is too far
- **WHEN** the owner no longer hears a variant as the Adjutant
- **THEN** that variant is not kept

#### Scenario: Nothing passes
- **WHEN** no variant passes both judgements
- **THEN** all sessions keep the default voice, and the result of the trial is recorded

### Requirement: The number of variants stays small
The system SHALL keep at most four variants besides the default voice.

#### Scenario: More sessions than variants
- **WHEN** more sessions speak than there are variants
- **THEN** variants repeat, and the spoken name of the session tells the speakers apart

### Requirement: A session keeps its voice
The system SHALL give the same project the same variant every time, and SHALL give the session in interactive voice mode the default voice.

#### Scenario: The same project on another day
- **WHEN** a session of a project speaks on a later day
- **THEN** it uses the variant that project had before

#### Scenario: The session in voice mode
- **WHEN** a session is in interactive voice mode
- **THEN** it speaks with the default voice

### Requirement: A variant does not cost clarity
The system SHALL keep a variant only if the sentences used to check clarity are understood as well with it as with the default voice.

#### Scenario: A variant that blurs consonants
- **WHEN** the owner understands the test sentences less well with a variant
- **THEN** that variant is not kept

