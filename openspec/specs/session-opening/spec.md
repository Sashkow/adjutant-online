# session-opening Specification

## Purpose
Opening a new Claude Code session in a repository from the shell with `voice.sh open-session`, in a terminal tab of the VS Code window that has the repository open or in a new window, so that another session can start one and then reach it.
## Requirements
### Requirement: A session can be opened in a repository from the shell
`voice.sh open-session <repo path> [tab name]` SHALL open a new Claude Code session whose working folder is the repository, wait until it is registered, and print `opened <session name>` with exit status 0. It SHALL refuse a path that is missing, not the top folder of a git repository, or outside the home folder, printing `bad-path` with exit status 2. When no session registers in time (30 seconds after the terminal starts by default, or the time given with `--wait SECONDS`), it SHALL print `timeout` with exit status 4 and leave the terminal open. The new session SHALL start in the permission mode of the calling session.

#### Scenario: Session opened
- **WHEN** the command center runs `voice.sh open-session ~/thoughtbubble/ari-radio-ocean`
- **THEN** it prints `opened ari-radio-ocean-<id>`, exits 0, and that name is listed by `voice.sh sessions`

#### Scenario: Same permission mode as the caller
- **WHEN** the calling session runs in `auto` mode
- **THEN** the new session is started with `--permission-mode auto`

#### Scenario: Not a repository
- **WHEN** the path is `~/Downloads`
- **THEN** it prints `bad-path`, exits 2, and nothing is opened

#### Scenario: Trust prompt never answered
- **WHEN** Claude Code waits on a prompt in the new terminal and does not register within the wait
- **THEN** it prints `timeout` and exits 4, and the tab stays open

### Requirement: An open window for the repository gets a new tab
When a VS Code window has the repository open as a workspace folder, the new session SHALL start in a new terminal tab of that window, named after the given tab name (default `claude`). No new window SHALL be opened.

#### Scenario: Window already open
- **WHEN** a window has `ari-radio-ocean` open and `open-session` is run for it
- **THEN** a new tab named `claude` appears in that window running Claude Code, and no window is added

### Requirement: Without such a window, a new window is opened
When no window has the repository open, the folder SHALL be opened in a new VS Code window, and the extension in that window SHALL start the terminal with Claude Code once it activates.

#### Scenario: No window
- **WHEN** no window has `gene` open and `open-session` is run for it
- **THEN** a new window opens on that folder with a tab running Claude Code, and the session's name is printed

### Requirement: The new session is reachable like any other
The opened session SHALL be listed by `voice.sh sessions` and SHALL be reachable by teleport and by `SendMessage` under its listed name.

#### Scenario: Teleport to it
- **WHEN** the owner asks to move the voice to the newly opened session
- **THEN** teleport types `/adjutant-online` into its tab and voice mode moves there

### Requirement: Only fixed text is typed
The extension SHALL type only `claude` into a terminal it has just created for an open request, followed by `--permission-mode` and the mode only when the mode is one Claude Code accepts. It SHALL NOT type any other text taken from the request. The repository and tab name SHALL be passed as terminal options.

#### Scenario: A mode that is not a mode
- **WHEN** the mode in a request is `auto; rm -rf ~`
- **THEN** only `claude` is typed

#### Scenario: A tab name with a command in it
- **WHEN** the tab name in a request is `x; rm -rf ~`
- **THEN** that text appears only as the tab's name, and only `claude` is typed

