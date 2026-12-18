## Why

terran-command-center now runs one VS Code window, opened from `terran-command-center.code-workspace`, holding three kinds of session tab: main and comm tabs in the left editor group, scv tabs (sessions in other repositories) in the right group (its change `comm-and-scv-tabs`, design decisions 10 and 11). Its supervisors can open a session (`voice.sh open-session`, change `open-session-in-repo`) but cannot say which window it goes to or where in that window, cannot close a tab, and cannot bring a session from another window. So today they tell the owner on screen where to drag a tab and which tab to close by hand. The Explorer of a multi-root window also does not follow the tab the owner is working in, and an scv tab's own report ("concluded", "I need the owner", "archived") is never heard, because a turn another session started is silent. The owner confirmed this request in text (2026-12-18, through terran-command-center).

## What Changes

- **`voice.sh open-session` gains a target window and a placement.** `--window <workspace file or folder>` opens the session in the window that has that workspace, even when the repository has a window of its own; no new window is opened for it. `--after <session name>` puts the tab in the left editor group directly after that session's tab; `--group right` puts it in the right group. Without these options it behaves as today.
- **New trigger `voice.sh close-session <session name>`** closes that session's terminal tab and waits until the session has ended. It refuses the calling session itself and the session that holds the voice.
- **New trigger `voice.sh move-session <session name> --window <workspace> [--after <session name> | --group right]`** brings an existing session into the target window. A spike settles how: moving the live terminal (VS Code's detach and attach of terminal processes), or, the planned way, closing the old tab and resuming the session there with `claude --resume <session id>`. The session id and name are kept.
- **The Explorer follows the active terminal tab.** When the active terminal changes, the extension reveals and expands that terminal's repository root in the Explorer and collapses every other root (changed by the owner after the first live check). It acts only when the Explorer is already visible, never opens it, and never takes keyboard focus from the terminal.
- **An scv tab's own report is announced.** Exception to "a turn another session started is handled silently": when a worker session sends the session that assigned it work its own report (concluded, needs the owner, archived), and that session holds the voice, it says "Message from <sender>." and the first sentence. The sender is the tab's short name from `voice.sh sender` (change `announced-sender-name`). A report that needs the owner is spoken as a priority alert.
- The extension still types only fixed text: `claude`, `claude --resume <session id>` with an id that has been checked, and `/adjutant-online`.

Not in this change: renaming a tab when it gets a new purpose (requested separately; `move-session` and `close-session` address sessions by name and resolve the name when they run, so a later rename does not break them); saying a sender as project plus tab name, which is `announced-sender-name`.

## Capabilities

### New Capabilities

- `session-tabs`: the target window and placement of `open-session`, the `close-session` trigger, and the `move-session` trigger, with their result lines and exit codes.
- `explorer-follow`: revealing the active terminal's repository in the Explorer of a multi-root window, without opening the Explorer or taking focus.

### Modified Capabilities

- `peer-talk`: "A peer-started turn is silent" gains the exception for a worker's own report to the session holding the voice.

## Impact

- `scripts/voice-open-session.py`: `--window`, `--after`, `--group`; new subcommands, or a sibling script, for `close-session` and `move-session`; `scripts/voice.sh` dispatches them.
- `vscode-extension/extension.js`: report each window's workspace file; create terminals in the editor area at a view column and position; answer close and move requests; follow the active terminal in the Explorer (a new setting to switch it off). New extension version; every window must be reloaded.
- `skills/adjutant-online/SKILL.md` and `skills/spell/core.md`: the report exception; reinstall the skills.
- Builds on `open-session-in-repo` (not yet archived): that change must be archived first, or this one's `session-tabs` requirements are folded into its `session-opening` spec at archive time.
- terran-command-center: its rules switch from "tell the owner where the tab belongs" to the new options, and its assignment message must tell scv tabs to open a report with the `Report:` line (see design). The workspace file and folder adding stay there.
