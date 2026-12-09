## ADDED Requirements

### Requirement: Speech addressed to someone else gets no spoken answer
While voice mode is on, the system SHALL NOT speak in answer to a phrase plainly addressed to someone else, and SHALL write one line on screen for it instead. It SHALL say "Please repeat." only for a phrase meant for the session that cannot be understood.

#### Scenario: A phone call
- **WHEN** the owner is on a phone call and the microphone hears him talking to the caller
- **THEN** nothing is spoken, and each phrase gets one line on screen

#### Scenario: A garbled request
- **WHEN** a phrase is plainly meant for the session but makes no sense
- **THEN** the session says "Please repeat." and does nothing

### Requirement: A false spoken line is corrected aloud at once
When a line the session has already spoken turns out to be false, the system SHALL say the correction aloud at once, before it retries or takes any other step.

#### Scenario: A failed release announced as published
- **WHEN** the session has said a release is published and then finds the request failed
- **THEN** it first says aloud that the release was not published, and only then retries
