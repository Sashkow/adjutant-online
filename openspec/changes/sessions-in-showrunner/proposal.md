## Why

The owner wants to stop running Claude Code in VS Code. Eight windows take about 5 GB of RAM and keep the CPU busy. The plan is terminal tabs, with files read in Sublime. The owner wants low CPU and RAM use, reliable movement between sessions, one view of what every session is doing, and the same terminals on the phone. The owner chose Showrunner (https://github.com/Bendzae/showrunner) over Herdr, Claude Squad, fleet and Zed because of its phone view.

Today three parts of adjutant-online assume VS Code:
- `voice.sh open-session` asks the VS Code extension to create a terminal (change `open-session-in-repo`).
- Teleport has the extension type `/adjutant-online` into the target's terminal.
- `voice.sh sessions` takes tab names from the extension's `terminals-<pid>.json` reports.

None of these works for a session that runs outside VS Code.

**What the research found (2026-12-15) changes the premise.** Showrunner 0.30.0 (2026-12-01) replaced tmux with herdr-core (`hc`). The same release removed the mobile web UI (`showrunner serve`). The phone view now comes from the Herdr mobile app, which connects to the machine over SSH. Showrunner now builds on Herdr; it is no longer an alternative to it. So this change targets herdr-core terminals, not tmux. Details are in design.md, "Findings".

## What Changes

- **Install** (owner-run, after approval): herdr-core (`hc`), Showrunner, and optionally the Herdr desktop app. The Herdr mobile app goes on the phone, and Tailscale SSH gives it a way in. No port opens to the internet. A new `scripts/install-showrunner.sh` checks the result and prints the steps; it does not run them silently.
- **`voice.sh open-session`** gets a second backend. When `hc` is running (or `--backend hc` is given), it starts `claude` in a new hc terminal with `hc run --cwd <repo> --name <tab> --label adjutant.repo=<repo>`. The terminal also carries `herdr.space` and `herdr.tab` labels, so it shows in Herdr and on the phone. The VS Code backend stays the default until the owner switches. The result lines and exit codes stay as they are, plus `no-backend` (3) in place of `no-vscode` when neither backend is available.
- **Teleport** finds the target's hc terminal (from `HC_TERMINAL_ID` in the Claude process's environment) and types `/adjutant-online` with `hc send <terminal> /adjutant-online --if idle`. For sessions in VS Code it uses the extension as before. There is no `tmux send-keys`, because Showrunner no longer uses tmux.
- **`voice.sh sessions`** also lists hc terminals: its name, Showrunner's `project/task/session` ref when it has one, and the hc status (`working`, `blocked`, `done`, `idle`). It still reads the VS Code reports while windows remain.
- **Transition:** both backends work side by side. Nothing VS Code-specific is removed in this change.

## Capabilities

### New Capabilities

- `terminal-backend`: opening sessions in herdr-core terminals (`no-vscode` becomes `no-backend`), listing them beside VS Code ones, and the rule that nothing is exposed to the internet. (`session-opening` from `open-session-in-repo` is not archived yet, so the hc opening is specified here and folded in at archive time.)

### Modified Capabilities

- `voice-teleport`: the target can be an hc terminal; the wake-up goes through `hc send` instead of the extension.

## Impact

- `scripts/voice-open-session.py`, `scripts/voice-teleport.py`, `scripts/voice.sh`, and their tests. A new small `hc` wrapper module.
- `vscode-extension/` is unchanged.
- `skills/adjutant-teleport/SKILL.md` and `skills/adjutant-online/SKILL.md`: wording ("terminal tab", not "VS Code tab").
- **Other repositories:** terran-command-center's `CLAUDE.md` delegation rule (line 23) calls `voice.sh open-session` and names `no-vscode` (3). That line needs `no-backend`. The `delegate-changes-from-command-center` change and the archived `message-relay` change mention the VS Code path. `adjutant-online-brew` (the work Mac edition) copies the VS Code extension (PARITY.md) and is not affected unless the owner wants hc there too.
- New dependencies on the owner's machine: `hc` (Apache-2.0), `showrunner` (MIT), and the Herdr app (Apache-2.0).
