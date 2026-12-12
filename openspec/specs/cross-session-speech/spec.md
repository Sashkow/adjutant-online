# cross-session-speech Specification

## Purpose
How sessions in voice mode speak about messages exchanged with other Claude Code sessions: one voice per exchange, the arrival line with the sender, and questions for the owner kept from silence.
## Requirements
### Requirement: A session in voice mode speaks for the sessions that answer it
While a session is in interactive voice mode, that session SHALL be the only one that speaks about messages exchanged between sessions: it reports every message it receives from another session, and the notifier SHALL NOT speak the closing message of a turn that another session started in answer to it.

#### Scenario: Two sessions answer the voice session
- **WHEN** the session in voice mode asks two other sessions for a report and both reply
- **THEN** the owner hears each report once, from the session in voice mode
- **AND** neither of the two other sessions speaks a notification for the turn in which it replied

#### Scenario: A session works for the owner at the same time
- **WHEN** another session ends a turn that the owner started, while a session is in voice mode
- **THEN** its notification is spoken as usual

### Requirement: A received message is announced with the line and the sender
In voice mode, the session SHALL say "Receiving incoming transmission.", then "From" and the name of the sending session, before it reports a message received from another session.

#### Scenario: A reply arrives
- **WHEN** a reply from the session "adjutant-online-96" reaches the session in voice mode
- **THEN** the owner hears "Receiving incoming transmission. From Adjutant online, ninety six." and then the report

#### Scenario: Two replies arrive together
- **WHEN** replies from two sessions arrive before either was reported
- **THEN** each is announced with the line and its own sender, one after the other

### Requirement: A question for the owner is never lost to silence
A session whose notification is withheld SHALL pass on any question that only the owner can answer to the session in voice mode, which SHALL speak it with the alert opening.

#### Scenario: A silent session needs a decision
- **WHEN** a session answers the voice session and its turn ends with a question for the owner
- **THEN** the question is part of its reply
- **AND** the session in voice mode speaks it, opened as a priority alert from that session

