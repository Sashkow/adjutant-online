# session-tabs Specification

## Purpose
Triggers in `voice.sh` that open a Claude Code session in a chosen VS Code window and editor group, close a session's tab, and move a session into another window; the VS Code extension carries them out. Created by change command-center-tab-triggers.
## Requirements
### Requirement: A session can be opened in a given window
`voice.sh open-session` SHALL accept `--window <path>`, where the path is a `.code-workspace` file or a folder. With it, only the VS Code window opened from that workspace file, or on that single folder, SHALL take the request, even when another window has the repository open, and the repository SHALL NOT need to be a folder of that window. When no such window takes the request in time, it SHALL print `no-window` with exit status 3 and SHALL NOT open a window.

#### Scenario: Repository with its own window
- **WHEN** an `ari-ose-lab` window is open and the command center runs `voice.sh open-session ~/thoughtbubble/ari-ose-lab --window ~/thoughtbubble/terran-command-center/terran-command-center.code-workspace`
- **THEN** the new tab opens in the command-center window, the `ari-ose-lab` window is unchanged, and it prints `opened <session name>`

#### Scenario: Target window not open
- **WHEN** no window is opened from the given workspace file
- **THEN** it prints `no-window`, exits 3, and no window is opened

### Requirement: A new tab is placed in a group and position
`voice.sh open-session` SHALL accept `--group right`, which puts the new terminal tab in the right editor group (creating it if needed), and `--after <session name>`, which puts it in the editor group of that session's tab, directly after it. The two options SHALL be exclusive. Placing the tab SHALL NOT move keyboard focus. When the named session has no tab in the target window, the tab SHALL go into the left group and the result line SHALL be `opened <session name> unplaced`.

#### Scenario: Comm tab after main
- **WHEN** main, named `terran-command-center-4a`, opens a session with `--after terran-command-center-4a`
- **THEN** the new tab is in the left group directly after main's tab, and typing still goes where it went before

#### Scenario: Scv tab
- **WHEN** a supervisor opens a session in `canon` with `--group right` and the window has only one group
- **THEN** a right group is created and the new tab is in it

#### Scenario: Anchor missing
- **WHEN** `--after` names a session that has no tab in the target window
- **THEN** the tab is placed in the left group and the result is `opened <name> unplaced`

### Requirement: A tab's name survives a window reload
A tab name given to `open-session` (or kept by `move-session`) SHALL still be shown whole after the window is reloaded and its terminals are reattached, and SHALL be listed by `voice.sh sessions` with ordinary spaces. The extension SHALL join the name's words with no-break spaces, because VS Code takes a reattached terminal's saved name as a process title and cuts it at the first ordinary space (found in the live check of 2026-12-18: "tab triggers" became "tab").

#### Scenario: Reload
- **WHEN** a tab opened as "tab triggers" is in a window that is reloaded
- **THEN** the tab still reads "tab triggers", and `voice.sh sessions` lists `tab: tab triggers`

### Requirement: A session's tab can be closed
`voice.sh close-session <session name>` SHALL close that session's terminal tab, in whichever window holds it, and wait until the session's process has ended, printing `closed <name>` with exit status 0. It SHALL print `unknown <name>` (exit 2) for a name not in `voice.sh sessions`, `refused self` (exit 2) when the session is the caller, `refused voice` (exit 2) when the session's voice-mode listener is running, `no-vscode` (exit 3) when no window holds its terminal, and `timeout` (exit 4) when the process has not ended 10 seconds after the tab closed. Nothing SHALL be typed into the terminal.

#### Scenario: Archived change
- **WHEN** a supervisor runs `voice.sh close-session adjutant-online-7c` for an scv tab whose change is archived
- **THEN** that tab disappears, the session is no longer listed, and it prints `closed adjutant-online-7c`

#### Scenario: The voice holder
- **WHEN** the named session is the one listening to the microphone
- **THEN** it prints `refused voice`, exits 2, and the tab stays open

### Requirement: A session can be moved into a given window
`voice.sh move-session <session name> --window <path> [--after <session name> | --group right]` SHALL bring the session into the target window at the given placement, keeping its conversation, working folder and permission mode, and print `moved <name>` with exit status 0 once the session is listed again. When the session's id changes in the move, the result line SHALL be `moved <name> <new session id>`. It SHALL refuse with exit status 2 a session in the middle of a turn (`refused busy`), the caller (`refused self`) and the voice holder (`refused voice`), and print `no-window` (exit 3) when the target window is not open, before anything is closed. When the session was ended but could not be resumed, it SHALL print `failed resume <session id> <folder>` with exit status 4. A session already in the target window SHALL only be placed. Everything that decides whether the session can start again SHALL be checked before its tab is closed: a session id that is not a UUID or a working folder that no longer exists SHALL fail with exit status 4 and change nothing. A session that has no saved conversation yet (it never had a prompt, so its transcript is missing or holds no message) SHALL be replaced by a fresh Claude Code session in the target tab, and the result SHALL be `moved <name> <new session id>`; if that fresh session does not start, the result SHALL be `failed start <folder>` (exit 4).

#### Scenario: Adoption of a session from another window
- **WHEN** main runs `voice.sh move-session ari-ose-lab-2b --window <command-center workspace> --group right` and that session is idle in the `ari-ose-lab` window
- **THEN** its tab leaves the `ari-ose-lab` window, a tab in the command center's right group continues the same conversation, and it prints `moved ari-ose-lab-2b`

#### Scenario: Busy session
- **WHEN** the session is mid-turn
- **THEN** it prints `refused busy`, exits 2, and nothing changes

#### Scenario: Session without a conversation
- **WHEN** a session opened a few seconds ago, before any prompt, is moved
- **THEN** its tab is closed, a fresh session starts in the target tab, and it prints `moved <name> <new id>`

#### Scenario: Resume fails
- **WHEN** the old tab is closed and the new tab's session does not register in time
- **THEN** it prints `failed resume <id> <folder>`, exits 4, and the transcript is untouched

### Requirement: Only fixed text is typed for a move
When a move resumes a session, the extension SHALL type only `claude --resume <id>`, followed by `--permission-mode <mode>` when the mode is one Claude Code accepts, and SHALL type nothing when the id is not a UUID.

#### Scenario: Forged id
- **WHEN** a move request carries the id `x; rm -rf ~`
- **THEN** nothing is typed and the result is `failed`

