## MODIFIED Requirements

### Requirement: The asker reports the exchange once
The session that sent a message to another session SHALL report the exchange aloud once, when the reply arrives, with "Receiving incoming transmission.", then "From <sender>.", then the report. The asking session SHALL speak the report itself, whether or not voice mode is on and whether or not a listener is running, because the notifier stays silent for the turn in which the reply arrives. Outside voice mode and outside a narrated task, the line, the sender and the report SHALL be spoken in one call to the speaker with one double beep before it.

#### Scenario: Reply arrives
- **WHEN** the gene session receives the radio session's reply to its question
- **THEN** it says "Receiving incoming transmission.", "From ari radio ocean, thirty seven.", then the report

#### Scenario: Reply arrives without voice mode
- **WHEN** no session is in voice mode, or the listener ended without being switched off, and a reply reaches the session that asked
- **THEN** that session speaks one double beep, then "Receiving incoming transmission. From <sender>." and the report, with no pause and no second opening sound
- **AND** the session that answered speaks nothing
