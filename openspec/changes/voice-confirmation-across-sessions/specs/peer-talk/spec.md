## MODIFIED Requirements

### Requirement: The asker reports the exchange once
The session that sent a message to another session SHALL report the exchange aloud once, when the final reply arrives, opening with "Message from <sender>." in one line with the first sentence of the report, then the rest of the report, with the sender named as the capability `cross-session-speech` says, following the usual rules for speaking (voice mode, narration, or notification). A reply that asks for confirmation of an action SHALL NOT count as the final reply: it SHALL be voiced as the confirmation ritual, and the report SHALL wait for the reply that follows.

#### Scenario: Reply arrives
- **WHEN** the gene session receives the radio session's reply to its question
- **THEN** it says "Message from antenna." and the report, with no pause between them, when the radio session runs in a tab named "antenna"

#### Scenario: A confirmation question arrives first
- **WHEN** the radio session replies that it needs confirmation to push, and later replies that the push is done
- **THEN** the gene session voices the ritual for the push on the first reply, and gives its one report on the second
