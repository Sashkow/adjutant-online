## MODIFIED Requirements

### Requirement: A message from another session is announced with her line
When a reply arrives from another Claude session to a message this session sent, "Message from <sender>." SHALL be spoken before the agent reports it, in one line with the first sentence of the report. This holds with or without the fanservice word and also outside a narrated task. A session that receives a request from another session (a peer-started turn) SHALL NOT speak the line, or anything else, for that turn.

#### Scenario: Another session replies to this one
- **WHEN** a reply from another session arrives to a question this session asked
- **THEN** "Message from" and the sender's name are spoken once, and the owner is told in writing what the reply said

#### Scenario: Another session asks this one
- **WHEN** a message from another session arrives that asks this session to do something
- **THEN** nothing is spoken for that turn
