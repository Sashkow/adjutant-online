## 1. Spikes

- [x] 1.1 Move: in two windows, check whether `workbench.action.terminal.detachSession` and `attachToSession` can be driven from an extension without the owner picking, keep a running `claude` intact, and put the attached terminal in the editor area at a position; record the result in design.md decision 4
- [x] 1.2 Resume: check whether `claude --resume <id>` keeps the session id and name in the installed Claude Code, how to tell a session is mid-turn or has background tasks, and record it
- [x] 1.3 (method chosen from VS Code's source, see design decision 5; the visibility signal and lost keystrokes are checked live in 7.3) Explorer: check that a view contributed to the Explorer reports `visible` only while the Explorer is shown; find a reveal-and-expand that does not take focus, or measure keystrokes lost with `revealInExplorer` then `terminal.show(false)`; record the chosen method
- [x] 1.4 (live, owner) Placement: check that a terminal created with `ViewColumn.Active` after `show(true)` on an anchor lands directly after it, and that `ViewColumn.Two` creates the right group
- [x] 1.5 Agree the options, result lines and the `Report:` header with the terran-command-center supervisor; update design and specs if anything changes

## 2. Target window and placement

- [x] 2.1 Extension: add `workspaceFile` to `window-<pid>.json`
- [x] 2.2 Script: `--window` (workspace file or folder), `--after <session name>` (resolved to a shell pid), `--group right`; exclusive options; `no-window` (3) without opening a window; `opened <name> unplaced`
- [x] 2.3 Extension: claim only when the request's window matches; create the terminal in the editor area at the view column, after the anchor, with `preserveFocus`; correct the position with `moveActiveEditor` if needed; report `unplaced`
- [x] 2.4 Unit tests with a fake extension: window match, no-window, after, right group, unplaced, exclusive options

- [x] 2.5 Tab names survive a reload: join words with no-break spaces when the tab is created; read them back as spaces in the terminal report and `load_terminals` (bug from the live check, 2026-12-18)

## 3. Close

- [x] 3.1 Script: `voice.sh close-session <name>`: resolve the shell pid, refuse self and the voice holder, write `close-request.json`, wait for the process to end; result lines and exit codes
- [x] 3.2 Extension: dispose the terminal with that shell pid; write the result
- [x] 3.3 Unit tests: closed, unknown, refused self, refused voice, no-vscode, timeout

## 4. Move

- [x] 4.1 Script: `voice.sh move-session` by the path chosen in 1.1 (detach/attach, or close then resume): refusals before anything changes, placement as in 2, `moved <name> [<new id>]`, `failed resume <id> <folder>`; a session already in the target window is only placed
- [x] 4.2 Extension: the move request; type only `claude --resume <uuid>` with an allowed permission mode; nothing for a bad id
- [x] 4.3 Unit tests: moved, busy, self, voice, no-window, failed resume, forged id

- [x] 4.4 Check before closing whether the session can be resumed (transcript with a message, folder exists, UUID); a session with no conversation gets a fresh session and `moved <name> <new id>` (bug from the live check, 2026-12-18)

## 5. Explorer follow

- [x] 5.1 Contribute the "Session tab" view to the Explorer and the setting `adjutantVoice.explorerFollow` (default on)
- [x] 5.2 On active terminal change (debounced): find the repository from the session's cwd, else the shell's; reveal and expand by the method from 1.3, only while the view is visible; collapse every other root (owner, 2026-12-18), and a one-time hint when a hidden or collapsed view skips the follow

## 6. Report exception

- [x] 6.1 `skills/adjutant-online/SKILL.md` and `skills/spell/core.md`: a worker's `Report:` message to the session that assigned the work, while it holds the voice, is said as "Message from <sender>." plus its first sentence (alert opening for `needs-owner`); everything else in a peer-started turn stays silent
- [x] 6.2 Reinstall the skills (`scripts/install-skills.sh`)

## 7. Release and check

- [x] 7.1 Bump the extension version, package, install (done: 0.1.19 installed, skills reinstalled); the owner reloads every window
- [x] 7.2 Update `README.md` for the new triggers and the setting
- [x] 7.3 Live: open a comm tab after main and an scv tab on the right in the command-center window while the repository has its own window; close one; move one in; switch tabs with the Explorer shown, hidden and on another view, typing at once (passed 2026-12-18 with 0.1.20–0.1.22: placement, Explorer follow with collapse, close, move with and without a conversation, names across reloads)
- [x] 7.4 Live: an scv report reaches main while main holds the voice (spoken), and a comm tab without the voice (silent) (voiced half passed 2026-12-18: main held the voice and spoke both reports of a test scv tab, the second as "Message from report check."; the silent half was not run, and the owner chose to archive anyway)
- [x] 7.5 `openspec validate command-center-tab-triggers`; tell the terran-command-center supervisor which triggers exist
