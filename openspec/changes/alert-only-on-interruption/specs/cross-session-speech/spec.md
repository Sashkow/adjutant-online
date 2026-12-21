## MODIFIED Requirements

### Requirement: A question for the owner is never lost to silence
A session whose notification is withheld SHALL pass on any question that only the owner can answer to the session in voice mode, which SHALL speak it as an urgent line (`say.js --priority --alert`) with no alert words of its own: "Priority alert!" is heard only if it cuts into a reading in progress.

#### Scenario: A silent session needs a decision
- **WHEN** a session answers the voice session and its turn ends with a question for the owner
- **THEN** the question is part of its reply
- **AND** the session in voice mode speaks it as an urgent line from that session

#### Scenario: The question arrives during a reading
- **WHEN** the session in voice mode speaks such a question while a spell reading is in progress
- **THEN** the reading is cut and the question opens with "Priority alert!"
