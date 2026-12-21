## MODIFIED Requirements

### Requirement: Opening words of an interrupting notification
"Priority alert!" (in Ukrainian, a called-out "Увага!") SHALL be spoken only when a short urgent line cuts into a long reading in progress: a narration, a spell reading, a slow reading or a briefing. Urgent lines are sent with `--priority --alert`, and the speaker alone SHALL add the words; no skill, notifier or relay SHALL write them as a fixed opening. With nothing being read, the urgent line SHALL be spoken without them, and a line that is not urgent never gets them.

#### Scenario: Failed task interrupts a reading
- **WHEN** a notification about a failed task interrupts a reading
- **THEN** the sound is followed by "Priority alert!", "Message from", the source, and then the message

#### Scenario: Failed task with nothing being read
- **WHEN** a notification about a failed task is spoken and no reading is in progress
- **THEN** the sound is followed by "Message from", the source, and the message, with no "Priority alert!"

#### Scenario: Finished task interrupts a reading
- **WHEN** a notification about a successful task interrupts a reading
- **THEN** the sound is followed by "Message from", the source, and then the message

#### Scenario: Ukrainian failure message
- **WHEN** a failure notification written in Ukrainian interrupts a reading
- **THEN** the sound is followed by "Увага!" in the Ukrainian voice, the source, and then the message

#### Scenario: A needs-owner report during a narration
- **WHEN** a worker's needs-owner report is spoken while a narration line is playing
- **THEN** the narration is cut, "Priority alert! Message from <sender>. …" is spoken, and the narration comes back

#### Scenario: Message already opens with the words
- **WHEN** an interrupting failure message already begins with "Priority alert!"
- **THEN** the words are spoken once
