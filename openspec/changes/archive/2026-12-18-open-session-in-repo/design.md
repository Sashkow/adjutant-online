## Context

- Teleport today: `voice-teleport.py` reads Claude Code's session registry (`~/.claude/sessions/<pid>.json`). It writes `teleport-request.json` in `~/.cache/adjutant-voice/`. Every VS Code window's extension watches that folder, and the one owning the target terminal claims the request by renaming it, types `/adjutant-online`, and writes `teleport-result.json`. Each extension instance also reports its terminals in `terminals-<pid>.json`.
- The extension activates `onStartupFinished`, so an instance runs in every window, including a newly opened one.
- A session's name in `voice.sh sessions` is its project folder plus a short id (`adjutant-online-42`).

## Goals / Non-Goals

**Goals:** one shell call that ends with a registered session in the given repository, or a clear failure; works whether or not a window for the repository is open; reuses the teleport file protocol.

**Non-Goals:** choosing which repository or session to delegate to (terran-command-center's rule); passing a task to the new session (done with `SendMessage` afterwards); opening sessions outside VS Code (a plain terminal or tmux).

## Decisions

### D1. The trigger
```
voice.sh open-session <repo path> [tab name]
```
- Checks that the path exists and is the top folder of a git repository under the home folder.
- Takes a snapshot of the registered sessions, writes `open-request.json` (`{id, repo, tab, time}`) and waits.
- When a new session registers whose working folder is the repository, it prints `opened <session name>` and exits 0.

| First word | Exit | Meaning |
|---|---|---|
| `opened <name>` | 0 | session registered |
| `bad-path <path>` | 2 | missing, not a repository top folder, or outside the home folder |
| `no-vscode` | 3 | no window answered and `code` could not open one |
| `timeout <tab>` | 4 | terminal started but no session registered in time; the tab is left open |
| `failed <reason>` | 4 | anything else |

The tab name defaults to `claude`. The trigger never reuses an existing session; picking a fitting session is the caller's job.

### D2. An open window takes the request
Every extension instance reports its workspace folders and when its window last had focus (in a new `window-<pid>.json`, rewritten on focus). An instance whose workspace folder equals the repository claims `open-request.json` by rename, as teleport does. It then calls `vscode.window.createTerminal({ name: tab, cwd: repo })`, types `claude` with Enter (a fresh shell, not Claude Code, so one send is safe), and writes `open-result.json` with `status: started` and the terminal's shell pid. When several windows hold the folder, the one with the latest focus time claims; the others wait 1.5 seconds before taking it themselves (D7).

### D3. No window: open one, hand off by file
If no instance claims the request within three seconds, `voice.sh` runs `code --new-window <repo>`. The request stays in place with a longer validity (sixty seconds instead of ten). The new window's instance checks for a pending request on activation, claims it when the repository matches its workspace folder, and goes on as in D2.
*Alternative:* an existing instance calls `vscode.openFolder`. Rejected as the main path because it needs some window to exist already. `code --new-window` also works when VS Code is closed.

### D4. Registration is read from Claude Code's registry
After `started`, `voice.sh` polls `~/.claude/sessions/` for a new live process whose cwd is the repository, preferring the one whose parent shell pid matches the reported terminal. It then waits until the session's name appears in `voice.sh sessions`. Default wait: 30 seconds after `started`, plus up to 30 for a new window (open question 2).

### D5. Fixed typed text only
The extension types only `claude` into a terminal it has just created, or `claude --permission-mode <mode>` when the request names one of the modes Claude Code accepts (`acceptEdits`, `auto`, `bypassPermissions`, `manual`, `dontAsk`, `plan`). For teleport it types `/adjutant-online`. It never types any other caller-supplied text. The repository path and tab name are passed as `createTerminal` options, not typed, so a request file cannot inject a command line. The delegated task goes by `SendMessage` once the name is known.

### D6. The new session copies the caller's permission mode (decided)
`voice.sh open-session` finds the calling session among its own ancestor processes and reads the latest `permissionMode` recorded in that session's transcript. It puts the mode in the request. Sessions in the same mode do not hold each other's `SendMessage` for approval. If the mode is not found, or is `default`, Claude Code starts with no flag.

### D7. Decisions on the open questions
The owner chose: (1) the most recently focused window; (2) 30 seconds after the terminal starts, plus up to 30 for a new window, and the caller can override this with `--wait SECONDS`; (3) no initial prompt, the task goes by `SendMessage`; (4) see D6; (5) the caller decides.

## Risks / Trade-offs

- [The new session's permission mode holds peer messages for approval] → The delegated request may sit unread until the owner approves. The mode to start in is open question 4.
- [Several windows for the same folder] → D2's focus rule. The wrong window costs nothing but placement.
- [Claude Code shows a trust prompt for a folder it has not seen] → The session does not register until it is answered, which ends in `timeout`. The trigger reports it, and the caller tells the owner.
- [Extension not updated in a window] → That window never claims. The D3 fallback opens a second window for the same folder. The extension version check is documented in the install task.
- [Slow start on a cold VS Code] → A longer wait for new windows (D4).

## Migration Plan

Ship a new extension version together with the `voice.sh` subcommand. Old windows keep teleport working until they are reloaded. Rollback: remove the subcommand. A stale `open-request.json` expires on its own.

## Open Questions

All answered (D7).
