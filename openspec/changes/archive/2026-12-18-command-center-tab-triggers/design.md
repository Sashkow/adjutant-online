## Context

`open-session-in-repo` added `voice.sh open-session <repo> [tab]`: the script writes `open-request.json` in `~/.cache/adjutant-voice`; every window's extension reports its folders and last focus in `window-<pid>.json`; the most recently focused window that has the repository as a folder claims the request, runs `createTerminal({ name, cwd })` and types `claude [--permission-mode <mode>]`; the script waits for the session to appear in `~/.claude/sessions/<pid>.json`. Teleport already finds a session's terminal by its shell pid (`terminal.processId`), which is the parent of the session's pid.

terran-command-center's window is opened from `terran-command-center.code-workspace`; the repository of each registered tab is a folder of it. So the command-center window has, for example, `ari-ose-lab` among its folders while an `ari-ose-lab` window may also be open, and "most recently focused window with the folder" picks either.

Session tabs live in the editor area (terminal editors), in two groups.

## Goals / Non-Goals

**Goals:**
- A supervisor can open a session in the command-center window, in the right group or directly after a named tab.
- A supervisor can close a session's tab and move a session from another window into the command-center window.
- The Explorer shows the active tab's repository without disturbing the owner.
- The owner hears an scv tab's own report when the supervisor holds the voice.

**Non-Goals:**
- Knowing tab kinds or the registry: that stays in terran-command-center. The triggers take a window, a position and session names.
- Adding folders to the workspace file (terran-command-center's `tabs-cli add` does it).
- Renaming a tab; naming senders (`announced-sender-name`).

## Decisions

1. **Target window by workspace.** Each window's report gains `workspaceFile` (`vscode.workspace.workspaceFile`, a file URI, or empty for a folder window). `--window <path>` accepts a `.code-workspace` file, matched against `workspaceFile`, or a folder, matched against a folder window's single folder. Only that window may claim the request; the repository need not be one of its folders (the extension passes `cwd`, which works outside the workspace too). If no window matches within the claim wait, the result is `no-window` (exit 3) and no window is opened: opening a workspace window is the owner's choice, not a side effect.
   *Alternative*: open the workspace with `code <file>` when missing. Rejected: it would duplicate the owner's main window state silently.

2. **Placement in the editor area.** The terminal is created with `location: { viewColumn, preserveFocus: true }`.
   - `--group right`: `ViewColumn.Two` (VS Code creates the group if missing). Left is `ViewColumn.One`.
   - `--after <session name>`: the script resolves the name to its shell pid (as teleport does) and passes it. The extension finds that terminal, shows it without focus (`terminal.show(true)`) so it is the active editor of its group, then creates the new terminal in that group with `ViewColumn.Active`; with `workbench.editor.openPositioning` at its default (`right`) it lands directly after. The extension then moves it with `moveActiveEditor { to: 'position', value }` only if it did not land there (setting changed). The previously active terminal is shown again.
   - Named session not in that window: the tab goes into the left group (after its active tab) and the result line is `opened <name> unplaced`, so the supervisor can say so.
   - A session moved into a window where it already runs is only placed: its terminal is shown, moved into the editor area if it is in the panel, then moved with `moveActiveEditor` (by group, then by tab) or `moveEditorToRightGroup`, and the focus goes back to the terminal that had it.
   *Alternative*: address the anchor by tab name. Rejected: tab names repeat ("claude"); session names do not.

   - **Names survive a reload.** VS Code (1.107) restores a terminal's saved name through its process-title path, which keeps only the text before the first space (`terminalInstance`: `e.substring(0, e.indexOf(" "))` for a process title). The extension therefore joins a tab name's words with no-break spaces (U+00A0), which look the same and are not cut; the terminal report, `voice.sh sessions` and the Session Tab view read them back as ordinary spaces. Tabs named before 0.1.21 keep their cut names until renamed by hand.

3. **Closing a tab.** `voice.sh close-session <session name>` resolves the session's shell pid, writes `close-request.json`; the window that has that terminal calls `terminal.dispose()`. The script waits up to 10 s for the session's pid to exit. Results: `closed <name>` 0; `unknown <name>` 2; `refused self|voice` 2 (the caller itself, or the session whose listener is running: closing it would cut the owner off mid-sentence; move the voice first); `no-vscode` 3 (no window has the terminal); `timeout` 4 (tab disposed but the process still runs). Nothing is typed into the terminal.

4. **Moving a session: spike first, resume as the plan.** VS Code has no extension API to hand a terminal to another window. It has user commands to detach a terminal's process (`workbench.action.terminal.detachSession`) and to attach a detached one (`workbench.action.terminal.attachToSession`, a quick pick), backed by the shared pty host. The spike (task 1) checks whether these can be driven from an extension without the owner picking, across two windows, keeping the running `claude` intact, and whether the attached terminal can be put in the editor area at a position. If yes, that is used. Otherwise the resume path:
   1. Refuse when the session is mid-turn (its transcript's last entry is not the end of a turn) with `refused busy` (2), or holds the voice (`refused voice`), or is the caller (`refused self`).
   2. Read its `sessionId`, `cwd` and permission mode.
   3. Close its tab as in decision 3 and wait for the process to exit, so two processes never write one transcript.
   4. Open a terminal in the target window and position (decisions 1, 2) with `cwd` and type `claude --resume <sessionId> [--permission-mode <mode>]`. The id is checked as a UUID before it is typed.
   5. Wait for a session with that `sessionId` to register; print `moved <name>`. If Claude Code gives the resumed session a new id, print `moved <name> <new id>` so the registry can follow (the spike checks which happens).
   **Spike result (2026-12-18, VS Code 1.107, Claude Code 2.1.352):** `attachToSession` always shows a quick pick of detached processes and takes no argument, so an extension cannot attach without the owner picking: the resume path is used. `claude --resume` keeps the session id unless `--fork-session` is given, so the registry key survives; the `moved <name> <new id>` form stays as a guard. A session's `status` in `~/.claude/sessions/<pid>.json` (`idle` or not) tells mid-turn; running background tasks are not visible there and are lost in a move.
   Live check (2026-12-18): a session that has never had a prompt has no transcript, and `claude --resume` then has nothing to continue. Before the tab is closed, the move now checks the transcript (`~/.claude/projects/<cwd with every non-alphanumeric character as ->/<id>.jsonl`) for at least one user or assistant message. Without one there is nothing to lose, so the target tab starts a fresh `claude` and the result carries the new id. A missing working folder or a non-UUID id fails before anything is closed.
   If step 4 or 5 fails after the old tab is closed, print `failed resume <sessionId> <cwd>` (4): the conversation is intact in its transcript and the supervisor can retry.

5. **Explorer follow.** On `onDidChangeActiveTerminal`, debounced 300 ms:
   - The terminal's repository is the cwd of the Claude Code session whose parent is the terminal's shell pid, else `shellIntegration.cwd`, else `creationOptions.cwd`, mapped to the workspace folder that contains it. Nothing happens for a folder that is not a workspace folder, or in a window with one folder.
   - **Visible only:** extensions cannot read the `activeViewlet` context. The extension contributes a small view, "Session tab", to the Explorer container (it shows the active tab's repository and session name). Its `TreeView.visible` is true only while the Explorer is shown. If that view is hidden or collapsed, follow does nothing. Live check (2026-12-18): the view came up collapsed and the follow silently did nothing, which surprised the owner; the view is now contributed with `visibility: visible`, and the first skip in a multi-folder window shows a one-time message saying to expand it.
   - **Reveal and expand without focus:** `revealInExplorer` focuses the Explorer, so it is not used. The spike tries, in order: any Explorer command that reveals and expands a resource without focusing the view; and `revealInExplorer` followed at once by `terminal.show(false)`, measured for keystrokes lost while typing during a switch. Only a method that loses no keystrokes ships; if none does, the feature reveals on the next time the Explorer gains visibility instead of at the switch.
   - Setting `adjutantVoice.explorerFollow` (default on).
   - **Spike result (source of VS Code 1.107):** `revealInExplorer` opens the Explorer view without focus, selects the resource, then calls the view's `focus()`; no command reveals without focusing. So follow runs `workbench.files.action.collapseExplorerFolders` (the Explorer's own Collapse Folders: it only calls the view's `collapseAll()`, takes no focus and closes no editor), then `revealInExplorer <root>`, `list.expand` (on the focused Explorer, expanding the selected root), and gives the focus back with `terminal.show(false)` at once. Whether a key typed in that moment is lost needs the owner's live check (task 7.3); until then this is the shipped method. When the Explorer becomes visible because the owner opened it, the reveal runs and the focus stays in the Explorer, where the owner put it.

6. **The report exception lives in the skills, keyed by a header line.** A worker report opens with a line `Report: concluded | needs-owner | archived`. The session that receives it speaks only when all hold: the turn was started by another session, the message's first line is such a `Report:` line, the sender is a session this session assigned work to (it sent that session an assignment earlier), and this session holds the voice (its listener is running). It then says, as one `--keep` line, "Message from <sender>." plus the first sentence after the header, with the sender from `voice.sh sender`; `needs-owner` is spoken with the alert opening. The notifier in the extension stays silent for that turn, as for every peer-started turn: one voice per report. A message without the header, or from a session it did not assign, stays silent as today.
   *Alternative*: detect reports from the registry. Rejected: adjutant-online does not read terran-command-center's registry; the header is the contract, and terran-command-center's assignment message tells scv tabs to use it.

## Risks / Trade-offs

- [Closing a tab ends a session the owner still wanted] → `close-session` is called only by supervisors under terran-command-center's rules (archive verified, or the owner's yes); the trigger itself refuses the voice holder and the caller.
- [Resume after close fails and the session vanishes from the screen] → the transcript is kept; the result line carries the resume command's arguments.
- [A resumed session is a different process: running background tasks and in-flight tool calls are lost] → refuse while mid-turn; background shells are still lost. The spike checks whether a session's running background tasks can be detected; if so, they are refused as `refused busy` too.
- [`openPositioning` changed by the owner] → corrected with `moveActiveEditor`.
- [The Explorer reveal steals a keystroke] → only a method measured to lose none ships (decision 5).
- [A scv forgets the header] → its report is silent, as today; the supervisor still reads it.

## Migration Plan

1. Spikes (move, Explorer focus and visibility).
2. `--window`, placement, `close-session`; extension released and windows reloaded.
3. `move-session` by the chosen path.
4. Explorer follow.
5. Skills: report exception; tell the terran-command-center supervisor the new options and the `Report:` header.

Rollback: the options are additive; an older extension ignores the new request files (the script then times out with `no-vscode`).

## Open Questions

- Does `claude --resume <id>` keep the session id in the installed Claude Code version? (spike)
- Can a detached terminal be attached programmatically in another window? (spike)
