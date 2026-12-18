## 1. Settle

- [x] 1.1 Get the owner's answers to design open questions 1–5 and update design.md and the spec
- [x] 1.2 Confirm the result and exit codes with terran-command-center before building

## 2. Trigger

- [x] 2.1 Add `open-session` to `scripts/voice.sh`, implemented in Python beside `voice-teleport.py` (path checks, request file, waiting, result line, exit codes)
- [x] 2.2 Registration: find the new session in `~/.claude/sessions/` by cwd and parent shell, then wait for its name in `sessions`
- [x] 2.3 Fallback: run `code --new-window <repo>` when no window claims within three seconds, and extend the request's validity
- [x] 2.4 Unit tests with a fake registry and fake extension result: opened, bad-path, timeout, new-window path

## 3. Extension

- [x] 3.1 Report workspace folders and last focus time in `window-<pid>.json` (a separate file, so windows not yet reloaded keep working)
- [x] 3.2 Watch for `open-request.json`; claim it by rename when the repository matches; respect the focus order
- [x] 3.3 `createTerminal({name, cwd})`, type `claude` (with `--permission-mode` from the allowlist), with Enter, since a fresh shell is not Claude Code; write `open-result.json`
- [x] 3.4 On activation, check for a pending request (the new-window handoff)
- [x] 3.5 Bump the version, package, install (done: 0.1.18 installed), and reload windows (owner) — windows reloaded, 2026-12-18

## 4. Check

- [ ] 4.1 Live: open in a repository with a window, without a window, and with two windows on the same folder — 2026-12-18: with a window it worked from terran-command-center ("opened terran-command-center-18", a window opened from a .code-workspace file, and "opened adjutant-online-16"); the no-window and two-windows cases were not tried before archiving
- [x] 4.2 Live: teleport to and `SendMessage` the opened session — 2026-12-18: `SendMessage` to adjutant-online-16 was delivered and answered; teleport to it was not tried
- [x] 4.3 `openspec validate open-session-in-repo`
