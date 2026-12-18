## Why

In voice mode the terran-command-center session will change files only in its own repository. It will delegate changes in any other git repository under the home folder to a session working there (change `delegate-changes-from-command-center` in terran-command-center). When no session fits, it has to start one. Today nothing can: the VS Code extension only types `/adjutant-online` into terminals that already exist (teleport).

## What Changes

- New shell trigger **`voice.sh open-session <repo path> [tab name]`**. It opens a new Claude Code session in that repository, waits until the session is registered, and prints its name. It prints a result line and exits with a fixed status code, as `voice.sh teleport` does. terran-command-center relies on this interface.
- **Window already open for the repository:** the extension in that window adds a new terminal tab whose working folder is the repository and starts `claude` in it.
- **No window open:** `voice.sh` opens the folder in a new VS Code window and leaves a pending open request. The extension in the new window reads the request when it activates and starts the terminal with `claude` there.
- The new session appears in `voice.sh sessions` and can be reached by teleport and `SendMessage` like any other.
- The extension still types only fixed text: `claude` into a terminal it created itself, and `/adjutant-online` for teleport. Any task for the new session is sent afterwards with `SendMessage` (open question 3).

## Capabilities

### New Capabilities

- `session-opening`: the `open-session` trigger and its result and exit codes, picking a window or opening one, the handoff to a new window, waiting for registration, and the limits on what is typed.

### Modified Capabilities

None. Teleport (`voice-teleport`) is unchanged; the new code sits beside it and shares its request and claim pattern.

## Impact

- `scripts/voice.sh` (new subcommand) and a new `scripts/voice-open-session.py`, or a subcommand of `voice-teleport.py`, which already reads Claude Code's session registry and the extension's terminal reports.
- `vscode-extension/extension.js`: answer open requests with `createTerminal` (name, `cwd`) plus `sendText('claude')`, report each window's workspace folders and when it last had focus, and read a pending request on activation. The extension needs a new version, and every VS Code window must be reloaded.
- The `code` command must be on `PATH` to open a new window.
- The adjutant-teleport and adjutant-online skills need no change. terran-command-center's delegation rule calls the trigger.
