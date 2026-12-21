# peer-talk Specification

## Purpose
TBD - created by archiving change peer-talk-silence. Update Purpose after archive.
## Requirements
### Requirement: A peer-started turn is silent
A turn is peer-started when the prompt that opened it came from another Claude Code session (the transcript records `turnOrigin: "peer"`, not a hand-back from the session's own helper agent). During a peer-started turn the session SHALL speak nothing: no announcement, no narration line, no spoken closing line, except for a worker's report as below. The VS Code extension SHALL NOT speak the task-end notification of a peer-started turn, whether or not voice mode is on. The session's written reply to the asking session is unaffected.

A worker's report is a message whose first line is `Report: concluded`, `Report: needs-owner` or `Report: archived`, sent by a session that this session earlier assigned work to. When a peer-started turn opens with a worker's report and this session holds the voice (its voice-mode listener is running), the session SHALL say "Message from <sender>." and the first sentence after the header as one line, with the sender as `voice.sh sender` names it; a `needs-owner` report SHALL be sent to the speaker as an urgent line (`say.js --priority --alert`), with no alert words of its own, so "Priority alert!" is heard only if it cuts into a reading. It SHALL speak nothing else for that turn. The notifier stays silent for the turn.

#### Scenario: Another session asks this one
- **WHEN** a session in `ari-radio-ocean` receives a question from a session in `gene`, works on it, and ends its turn
- **THEN** nothing is spoken for that turn, and no task-end notification is spoken

#### Scenario: Voice mode off
- **WHEN** voice mode is off and a peer-started turn ends
- **THEN** no task-end notification is spoken

#### Scenario: Owner's next request to the same session
- **WHEN** after answering a peer, the owner gives the same session a task
- **THEN** that turn is owner-started and speaks as usual

#### Scenario: Worker concludes while the supervisor holds the voice
- **WHEN** main holds the voice and its scv tab "hoop length" sends "Report: concluded" followed by "The hoop length output is fixed. …"
- **THEN** main says "Message from hoop length. The hoop length output is fixed." and nothing more for that turn

#### Scenario: Worker needs the owner
- **WHEN** a worker's report is `Report: needs-owner`, its supervisor holds the voice, and nothing is being read
- **THEN** the supervisor says "Message from <sender>. …" with no "Priority alert!"

#### Scenario: Worker needs the owner during a reading
- **WHEN** a worker's report is `Report: needs-owner`, its supervisor holds the voice, and a reading is in progress
- **THEN** the reading is cut and "Priority alert! Message from <sender>. …" is spoken

#### Scenario: Supervisor without the voice
- **WHEN** a worker's report reaches a comm tab while main holds the voice
- **THEN** the comm tab speaks nothing

#### Scenario: Header from a stranger
- **WHEN** a session this session never assigned work to sends a message starting with `Report: concluded`
- **THEN** nothing is spoken

### Requirement: The asker reports the exchange once
The session that sent a message to another session SHALL report the exchange aloud once, when the reply arrives, opening with "Message from <sender>." in one line with the first sentence of the report, then the rest of the report. The sender SHALL be named as the capability `cross-session-speech` says. The asking session SHALL speak the report itself, whether or not voice mode is on and whether or not a listener is running, because the notifier stays silent for the turn in which the reply arrives. Outside voice mode and outside a narrated task, the announcement and the report SHALL be spoken in one call to the speaker with one double beep before it.

#### Scenario: Reply arrives
- **WHEN** the gene session receives the reply to its question from the session in `ari-radio-ocean`, in a tab named "antenna"
- **THEN** it says "Message from antenna." and the report, with no pause between them

#### Scenario: Reply arrives without voice mode
- **WHEN** no session is in voice mode, or the listener ended without being switched off, and a reply reaches the session that asked
- **THEN** that session speaks one double beep, then "Message from <sender>." and the report, with no pause and no second opening sound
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

