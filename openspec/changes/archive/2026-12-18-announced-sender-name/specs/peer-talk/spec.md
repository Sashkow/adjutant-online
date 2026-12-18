## MODIFIED Requirements

### Requirement: The asker reports the exchange once
The session that sent a message to another session SHALL report the exchange aloud once, when the reply arrives, opening with "Message from <sender>." in one line with the first sentence of the report, then the rest of the report. The sender SHALL be named as the capability `cross-session-speech` says. The asking session SHALL speak the report itself, whether or not voice mode is on and whether or not a listener is running, because the notifier stays silent for the turn in which the reply arrives. Outside voice mode and outside a narrated task, the announcement and the report SHALL be spoken in one call to the speaker with one double beep before it.

#### Scenario: Reply arrives
- **WHEN** the gene session receives the reply to its question from the session in `ari-radio-ocean`, in a tab named "antenna"
- **THEN** it says "Message from antenna." and the report, with no pause between them

#### Scenario: Reply arrives without voice mode
- **WHEN** no session is in voice mode, or the listener ended without being switched off, and a reply reaches the session that asked
- **THEN** that session speaks one double beep, then "Message from <sender>." and the report, with no pause and no second opening sound
- **AND** the session that answered speaks nothing
