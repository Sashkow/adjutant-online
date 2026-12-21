## ADDED Requirements

### Requirement: Sessions can be opened in herdr-core terminals
When the hc backend is selected (`--backend hc` or `ADJUTANT_SESSION_BACKEND=hc`), `voice.sh open-session <repo path> [tab name]` SHALL start Claude Code in a new herdr-core terminal whose working folder is the repository, labelled `adjutant.repo`, `herdr.space` (the repository folder name) and `herdr.tab` (the tab name). It SHALL pass the repository, the tab name and the permission mode as separate arguments, never as a shell line. It SHALL keep the result lines and exit codes of `open-session`, with `no-backend` (exit 3) when neither VS Code nor hc is available. It SHALL also accept `no-vscode` as a name for that case for one release.

#### Scenario: Opened in hc
- **WHEN** the hc backend is selected and `voice.sh open-session ~/thoughtbubble/ari-radio-ocean` is run
- **THEN** a terminal appears in `hc ls` with `herdr.space=ari-radio-ocean`, Claude Code registers in it, and `opened <name>` is printed with exit 0

#### Scenario: Caller's permission mode
- **WHEN** the calling session runs in `auto` mode
- **THEN** the hc terminal runs `claude --permission-mode auto`, not `--dangerously-skip-permissions`

#### Scenario: No backend
- **WHEN** the hc backend is selected but `hc` is not installed
- **THEN** `no-backend` is printed, the exit status is 3, and nothing is opened

#### Scenario: Default unchanged
- **WHEN** no backend is selected
- **THEN** the session is opened through the VS Code extension, as before

### Requirement: Session list includes herdr-core terminals
`voice.sh sessions` SHALL list sessions in herdr-core terminals beside those in VS Code. For each one it SHALL show the `herdr.tab` label, or Showrunner's `project/task/session` ref when the `showrunner.session` label is present, and the status hc reports. An hc terminal with no Claude process SHALL be listed as a tab with no session.

#### Scenario: Showrunner session listed
- **WHEN** Showrunner runs a session for task `fix-auth` in project `myapp`
- **THEN** `voice.sh sessions` lists it as `myapp/fix-auth` with its status

#### Scenario: Shell tab
- **WHEN** an hc terminal runs only a shell
- **THEN** it is listed as a tab with no session

### Requirement: Nothing is exposed to the internet
The installation recipe SHALL leave no port on a public interface: the phone reaches the machine only through Tailscale SSH. The recipe SHALL stop with a warning if an SSH server listens on an address outside loopback and the tailnet. It SHALL NOT turn on Tailscale SSH or change network settings by itself.

#### Scenario: Public sshd found
- **WHEN** an sshd listens on 0.0.0.0:22
- **THEN** the recipe stops and names the listener

#### Scenario: Network change left to the owner
- **WHEN** the recipe reaches the phone step
- **THEN** it prints the `tailscale up --ssh` line for the owner to run and does not run it
