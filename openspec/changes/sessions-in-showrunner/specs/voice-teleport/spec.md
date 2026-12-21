## MODIFIED Requirements

### Requirement: The target receives a typed command, not a peer's message
The move SHALL wake the target by typing the fixed text `/adjutant-online` and Enter into the target's terminal. When the target's Claude process has `HC_TERMINAL_ID` in its environment, this SHALL be done with `hc send <terminal> /adjutant-online --if idle`. Otherwise it SHALL be done through the VS Code extension. The move SHALL NOT rely on the target acting on a message from another session. No other text SHALL be typed by either path.

#### Scenario: Target refuses peer requests
- **WHEN** the target session would refuse a peer's request to switch on the microphone
- **THEN** the move still succeeds, because the target receives a typed slash command

#### Scenario: Request file with other text
- **WHEN** the request file contains a command other than a move
- **THEN** the extension types only `/adjutant-online`, or nothing

#### Scenario: Target in a herdr-core terminal
- **WHEN** the target session runs in an hc terminal opened by Showrunner
- **THEN** `/adjutant-online` is sent to that terminal with `hc send`, and the VS Code extension is not involved

#### Scenario: hc reports the target working
- **WHEN** `hc send --if idle` refuses because the target is working
- **THEN** nothing is typed, "Landing sequence interrupted." is spoken, and the screen says the target is busy
