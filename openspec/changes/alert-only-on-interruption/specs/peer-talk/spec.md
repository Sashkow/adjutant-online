## MODIFIED Requirements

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
