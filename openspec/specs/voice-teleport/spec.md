# voice-teleport Specification

## Purpose
TBD - created by archiving change adjutant-teleport. Update Purpose after archive.
## Requirements
### Requirement: Voice mode moves to another session on request
The skill `/adjutant-teleport <target>`, and a spoken request to move the voice while voice mode is on, SHALL move voice mode to the target session: the target takes the microphone and answers from then on, and the current session leaves voice mode. The owner SHALL NOT have to type in the target, switch to its tab, or press a key. Any spoken wording that asks to move or teleport the voice to a session SHALL count as such a request; no fixed phrase SHALL be required.

#### Scenario: Spoken move
- **WHEN** voice mode is on in one session and the owner says "Patch me through to the gene project."
- **THEN** the next phrase the owner speaks is answered by the gene project session, and the first session answers no more phrases

#### Scenario: Other wordings
- **WHEN** the owner says "Move to the radio session." or "Teleport to another session, the gene one."
- **THEN** each is handled as a request to move the voice

#### Scenario: Move by skill call
- **WHEN** the owner types `/adjutant-teleport 7d`
- **THEN** voice mode moves to the session whose name ends in "7d"

#### Scenario: Target tab hidden
- **WHEN** the target's terminal tab is not shown
- **THEN** the move still succeeds and the shown tab does not change

### Requirement: The target is found by name, tab or description
The target SHALL be accepted as a session name or id, the last characters of a session name, a VS Code terminal tab name, a project folder name, or a description of the session's work. When exactly one session matches, by name or by description, the move SHALL go ahead at once with no question. When several sessions match, the Adjutant SHALL name them and ask which one is meant, and SHALL move only to the session the owner then chooses. The current session SHALL NOT be a target.

#### Scenario: Description
- **WHEN** the target is "the radio session" and only one session works in `ari-radio-ocean`
- **THEN** that session is the target and the move goes ahead with no question

#### Scenario: Several matches
- **WHEN** the target is "the gene project" and seven sessions work in that project
- **THEN** nothing is moved yet; the Adjutant asks which session is meant and shows the candidates on screen

#### Scenario: Owner chooses among several
- **WHEN** the Adjutant has asked which of several sessions is meant and the owner names one of them
- **THEN** the move goes to that session with no further question

#### Scenario: Owner chooses none
- **WHEN** the Adjutant has asked which of several sessions is meant and the owner says "no", "cancel", or names none of them
- **THEN** nothing is moved and "Landing sequence interrupted." is spoken

#### Scenario: No match
- **WHEN** no session matches the target
- **THEN** nothing is moved, "Landing sequence interrupted." is spoken, and the reason is shown on screen

#### Scenario: Tab with no Claude session
- **WHEN** the target names a terminal tab that runs a plain shell and no Claude session
- **THEN** nothing is typed into that tab, "Unacceptable landing zone." is spoken, and the reason is shown on screen

#### Scenario: Name and description in one phrase
- **WHEN** the owner says "teleport to psy one in the project psy" and a tab named `psy1` runs no Claude session
- **THEN** the name words are tried as targets before the description is considered, the tab is found, and "Unacceptable landing zone." is spoken

#### Scenario: Description of an empty tab
- **WHEN** the target is a description with no name in it and it fits only an open, named tab that runs no Claude session
- **THEN** the session list shows that tab as having no session, nothing is typed into it, and "Unacceptable landing zone." is spoken

### Requirement: The target receives a typed command, not a peer's message
The move SHALL wake the target by typing the fixed text `/adjutant-online` and Enter into the target's terminal through the VS Code extension. It SHALL NOT rely on the target acting on a message from another session. The extension SHALL type no other text.

#### Scenario: Target refuses peer requests
- **WHEN** the target session would refuse a peer's request to switch on the microphone
- **THEN** the move still succeeds, because the target receives a typed slash command

#### Scenario: Request file with other text
- **WHEN** the request file contains a command other than a move
- **THEN** the extension types only `/adjutant-online`, or nothing

### Requirement: A busy target is refused
The move SHALL go ahead only when the target is idle: it runs no tool and its transcript has not changed in the last three seconds. Otherwise nothing SHALL be typed and the move SHALL fail.

#### Scenario: Target in the middle of a task
- **WHEN** the target is running a command
- **THEN** nothing is typed into it, "Landing sequence interrupted." is spoken, and the screen says the target is busy

### Requirement: Departure and arrival have their own lines and sounds
On a move, the departing session SHALL say "Teleportation field activated." and then play the Protoss power-down sound `ppwrdown`. The arriving session SHALL begin with the usual voice-mode start sound, as when voice mode is switched on, and then say "Teleportation complete. Adjutant online." in place of its usual opening line and greeting. A move to a terminal tab with no Claude session SHALL be announced with "Unacceptable landing zone."; every other failed move SHALL be announced with "Landing sequence interrupted." A missing sound file SHALL be skipped without error.

#### Scenario: Successful move
- **WHEN** voice mode moves from session A to session B
- **THEN** the owner hears, in order: "Teleportation field activated.", the power-down sound, the usual start sound, "Teleportation complete. Adjutant online."

#### Scenario: Evening arrival
- **WHEN** a move arrives between 18:00 and 23:59 and the evening greeting was not yet given today
- **THEN** the arrival line is "Teleportation complete. Adjutant online." and the evening greeting is not spoken

#### Scenario: Sounds missing
- **WHEN** `sc1-sounds` is not present
- **THEN** the lines are spoken without the sounds

### Requirement: A move needs no confirmation
A spoken move SHALL run without the "Nuclear missile ready." confirmation, because it changes no file and is undone by another move. A spoken "stop" heard before the command is typed SHALL halt the move.

#### Scenario: Spoken move
- **WHEN** the owner says "Move voice to the radio session."
- **THEN** the move starts at once with "Teleportation field activated."

#### Scenario: Stop over the departure line
- **WHEN** the owner says "stop" while "Teleportation field activated." is spoken
- **THEN** nothing is typed into the target and voice mode stays in the current session

