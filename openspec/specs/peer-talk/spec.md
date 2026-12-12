# peer-talk Specification

## Purpose
TBD - created by archiving change peer-talk-silence. Update Purpose after archive.
## Requirements
### Requirement: A peer-started turn is silent
A turn is peer-started when the prompt that opened it came from another Claude Code session (the transcript records `turnOrigin: "peer"`, not a hand-back from the session's own helper agent). During a peer-started turn the session SHALL speak nothing: no announcement, no narration line, no spoken closing line. The VS Code extension SHALL NOT speak the task-end notification of a peer-started turn, whether or not voice mode is on. The session's written reply to the asking session is unaffected.

#### Scenario: Another session asks this one
- **WHEN** a session in `ari-radio-ocean` receives a question from a session in `gene`, works on it, and ends its turn
- **THEN** nothing is spoken for that turn, and no task-end notification is spoken

#### Scenario: Voice mode off
- **WHEN** voice mode is off and a peer-started turn ends
- **THEN** no task-end notification is spoken

#### Scenario: Owner's next request to the same session
- **WHEN** after answering a peer, the owner gives the same session a task
- **THEN** that turn is owner-started and speaks as usual

### Requirement: The asker reports the exchange once
The session that sent a message to another session SHALL report the exchange aloud once, when the reply arrives, with "Receiving incoming transmission.", then "From <sender>.", then the report. The asking session SHALL speak the report itself, whether or not voice mode is on and whether or not a listener is running, because the notifier stays silent for the turn in which the reply arrives. Outside voice mode and outside a narrated task, the line, the sender and the report SHALL be spoken in one call to the speaker with one double beep before it.

#### Scenario: Reply arrives
- **WHEN** the gene session receives the radio session's reply to its question
- **THEN** it says "Receiving incoming transmission.", "From ari radio ocean, thirty seven.", then the report

#### Scenario: Reply arrives without voice mode
- **WHEN** no session is in voice mode, or the listener ended without being switched off, and a reply reaches the session that asked
- **THEN** that session speaks one double beep, then "Receiving incoming transmission. From <sender>." and the report, with no pause and no second opening sound
- **AND** the session that answered speaks nothing

### Requirement: A chain is passed back and retold by the first asker
A session answering another session's message that itself asks further sessions SHALL include in its written reply every exchange it had on the way: whom it asked, what was asked, and what came back, including what those sessions passed back to it. Only the first asker SHALL speak.

#### Scenario: Chain of three
- **WHEN** session A asks B, and B asks C before replying
- **THEN** B and C speak nothing, B's reply to A contains what B asked C and what C replied, and only A reports

### Requirement: Summary first, the full chain on request
The first asker's report SHALL by default give the general meaning of the whole exchange in a few sentences and SHALL end with "Ask me if you want the whole chain." when more than one session was involved beyond the asker. When the owner asks for it, the session SHALL retell every step in order: who asked whom, what was asked, and what each replied.

#### Scenario: Default report of a chain
- **WHEN** a chain A, B, C ends and A reports
- **THEN** the owner hears the general meaning and the offer of the whole chain

#### Scenario: Owner asks for the chain
- **WHEN** after the report the owner says "yes" or asks for the whole chain
- **THEN** A retells, in order: what A asked B, what B asked C, what C replied, and what B replied to A

#### Scenario: Single exchange
- **WHEN** A asked only B, and B asked no one
- **THEN** A reports the meaning without the offer

### Requirement: Spoken lines carry their origin
Every line handed to the speaker SHALL carry an origin, `owner` or `peer`, taken from the turn that produced it, so a message relay can discard `peer` lines. Without a relay the tag SHALL change nothing.

#### Scenario: No relay
- **WHEN** a line tagged `owner` is spoken with no relay running
- **THEN** it plays exactly as before

