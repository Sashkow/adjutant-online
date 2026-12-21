## Findings (checked 2026-12-15)

Sources: the Showrunner repository at v0.32.1 (README, `herdr/README.md`, `src/session.rs`, and the v0.29.12 tag for the old web UI); herdr-core at main (README, `docs/security.md`, `docs/commands.md`); herdr.dev, herdr.dev/mobile, herdr.dev/core; and this machine.

### Showrunner
- **Licence and activity:** MIT. Rust. Created 2026-03-09. 233 commits, about 90% by one author (Ben, ben@bendz.dev), plus one other contributor. 9 stars. Last release v0.32.1 on 2026-12-10. Releases come every few days. Formerly "claude-manager". It is young, has one maintainer, and its interface changes quickly. 0.30.0 rewrote the whole runtime.
- **Install on Linux:** a prebuilt x86_64/aarch64 Linux binary, by `curl … showrunner-installer.sh | sh` from the GitHub release (cargo-dist, with sha256 sums), by Homebrew (`brew install Bendzae/tap/showrunner`), or by `cargo install showrunner`. It needs herdr-core (`hc`) on the PATH. The Herdr desktop app is recommended as its front end.
- **No tmux any more.** From 0.30.0, sessions run in herdr-core terminals. Showrunner finds them by labels (`showrunner.session=cm__<project>__<task>__<session>`, `.agent`, `.project-path`) plus `herdr.space` (the task) and `herdr.tab` (the session). These names are stable and readable. hc's own ids (`t7`) are short. tmux is not installed on this machine.
- **No web UI any more.** `showrunner serve` was removed in 0.30.0. For the record, the old one had **no authentication**. It bound to 127.0.0.1:7878 by default, and the README said to expose it only through `tailscale serve`.
- **How it starts `claude`:** always `claude --dangerously-skip-permissions`. There is no setting to change this (`build_agent_command` in `src/session.rs`). New sessions get `--session-id <uuid>`; resumed ones get `--resume <id>` (or `--continue` for old sessions). It adds `--plugin-dir` (its own skills `/commit-push-task` and `/manage-sessions`) and `--append-system-prompt` (a session briefing), and optionally `--remote-control <name>`. By default each task session runs in its **own git worktree** on a task branch. An *adhoc* session runs in the project folder on the current branch. It does not adopt `claude` sessions it did not start. `showrunner migrate` moves its own old tmux sessions only.
- **CLI for scripts:** `showrunner list --json`, `session create`, `session adhoc`, `send`, `ask`, `output`, `attach`, `restore`.

### herdr-core (`hc`) and the phone
- Apache-2.0, 1.2k stars, active (last push 2026-12-14). Installs with `curl -fsSL https://releases.herdr.dev/core/install.sh | sh`; `hc update` updates it.
- **Who can connect:** the core listens on a **local Unix socket** in a 0700 state folder. It opens no TCP port. There is no API password: any program running as the owner's account can drive every terminal (`docs/security.md`). That is the same trust level as the VS Code extension's request folder today.
- **The phone:** the Herdr app (App Store and Google Play, named "Herdr") reaches the machine **over SSH**, "with nothing in between". It has no Herdr account and no relay. In it you can see every agent's status and type into its real terminal. Security is entirely SSH: key login, host keys and encryption.
- **Tailscale only:** this machine runs no sshd and has Tailscale (100.122.208.78). With **Tailscale SSH** (`tailscale up --ssh`), SSH is reachable only on the tailnet. Tailnet identity and ACLs authorise it, and no keys are needed. No port opens on the public interface, and no sshd needs to be installed. herdr-core does contain an opt-in "Herdr Cloud" network/relay client. It needs a login (`hc machine login`) and is waitlist-only. It stays off unless someone signs in.
- **Herdr desktop app on Linux:** `curl -fsSL https://releases.herdr.dev/app/install.sh | sh`. It needs a desktop session with a working Vulkan driver. Its CPU and RAM use is not measured yet (task 1.3).

## Context

The `open-session-in-repo` change has added `voice.sh open-session` through the VS Code extension. It is built; its live checks are pending. Teleport and the session list read Claude Code's registry (`~/.claude/sessions/<pid>.json`) and the extension's terminal reports.

## Goals / Non-Goals

**Goals:** sessions can live in herdr-core terminals and still be opened, listed and teleported to by voice. They appear in Showrunner, in the Herdr app and on the phone. VS Code keeps working during the transition. Nothing opens to the internet.

**Non-Goals:** removing the VS Code extension (a later change, once the owner has moved). Changing the brew edition. Managing Showrunner tasks and worktrees from voice.

## Decisions

### D1. Target herdr-core, use Showrunner as the view
adjutant-online talks to `hc` directly for opening, teleport and listing. It does not create sessions through `showrunner session create`, for three reasons:
- Showrunner always starts Claude with `--dangerously-skip-permissions`. The `open-session-in-repo` D6 rule (the new session copies the caller's permission mode) would be lost. Sessions would run with no prompts at all.
- A task session is put in a new worktree and branch. A delegated change from terran-command-center is meant to land in the repository's working copy.
- Showrunner's interface was rewritten two weeks ago, while hc's CLI is the documented, versioned layer underneath.

The terminals adjutant-online starts carry `herdr.space=<repo folder name>` and `herdr.tab=<tab>`, so they show in Herdr and on the phone. Showrunner's own sessions (made in its TUI or Herdr sidebar) are hc terminals too, so teleport and `sessions` see them as well. *Alternative:* `showrunner session adhoc <project>`. It runs in the project folder, but still with skipped permissions. This is open question 1.

### D2. Backend choice for open-session
`voice.sh open-session` uses hc when `ADJUTANT_SESSION_BACKEND=hc` is set or `--backend hc` is given. Otherwise it keeps the VS Code path. Once the owner has moved, the default flips to hc (open question 3). The command it runs:
```
hc run --bg --name <tab>-<short id> --cwd <repo> \
  --label adjutant.repo=<repo> --label herdr.space=<repo folder> --label herdr.tab=<tab> \
  claude [--permission-mode <mode>]
```
The arguments are passed as an argv list, never as a shell line built from caller text. The permission mode comes from the same allowlist as `open-session-in-repo` D5. Registration is detected as before (a new `~/.claude/sessions/` entry whose cwd is the repository). In addition, `HC_TERMINAL_ID` in the new process's environment must match the terminal `hc run` returned. Result lines and exit codes are unchanged, except that `no-vscode` (3) becomes `no-backend` (3). `no-vscode` stays as an alias for one release, so terran-command-center can update.

### D3. Teleport through `hc send`
For each live session, adjutant-online reads `HC_TERMINAL_ID` from `/proc/<pid>/environ` of the Claude process (readable for the owner's own processes). When it is present, the session lives in hc, and the move runs `hc send <terminal> /adjutant-online --if idle`. The `--if idle` flag adds hc's own idle check to the existing three-second transcript check. hc's draft hold keeps a half-typed line by the owner from being overwritten. When it is absent, the VS Code extension path runs as before. The typed text stays fixed.

### D4. One session list
`voice.sh sessions` merges three sources: the Claude registry (the sessions), `hc ls --json` (terminal name, labels, status), and the VS Code reports. Each session shows its tab as the `herdr.tab` label, or as Showrunner's `project/task/session` ref when the `showrunner.session` label is present. A session also shows hc's status, which Claude reports itself (OSC 7501). An hc terminal that runs no Claude process appears as a tab with no session, as VS Code tabs do now. That keeps "Unacceptable landing zone." working.

### D5. Install is a checked recipe, run by the owner
`scripts/install-showrunner.sh` prints the steps and checks each one: hc, showrunner, `showrunner herdr install`, and Tailscale SSH. It refuses to go on if an sshd listens on a non-loopback, non-tailnet address. It never runs `tailscale up --ssh` by itself, because that changes network access. The owner runs that line.

## Risks / Trade-offs

- [Showrunner's sessions run with no permission prompts] → Sessions that adjutant-online opens do not go through Showrunner (D1). The owner must know that sessions started from Showrunner's own UI skip all permissions. This is open question 1.
- [Showrunner is young, has one maintainer and changes its runtime quickly] → Depend only on hc's CLI and on Showrunner's `showrunner.session` label (read-only).
- [Anyone on the tailnet with SSH rights reaches every terminal] → Tailscale ACL: only the owner's own devices get `ssh` to this machine. This is a task, and the owner checks it.
- [The Herdr desktop app's Vulkan and RAM cost] → Measure it before dropping VS Code (task 1.3). The phone and Showrunner's TUI do not need the desktop app.
- [Claude Code's folder trust prompt in a new hc terminal] → Same as today: `timeout`, and the tab stays open. It can be answered from the phone.

## Migration Plan

1. Install hc and Showrunner, and leave VS Code as it is.
2. Turn on the hc backend by environment variable and try it.
3. Update terran-command-center's rule to `no-backend`.
4. Flip the default.
5. Later, a separate change retires the extension.

Rollback: unset the variable. hc terminals keep running and can be closed with `hc kill`.

## Open Questions

1. **Permissions:** Showrunner's own sessions always run `--dangerously-skip-permissions`. Is that acceptable for sessions started from its UI or the phone? Or should new sessions only ever be opened by `voice.sh open-session` (with the copied permission mode), with Showrunner used just as the view?
2. **Worktrees:** should a delegated change run in the repository folder (today's behaviour, D1), or in a Showrunner task with its own worktree and branch, merged back later?
3. **Front end:** the Herdr desktop app (a GPU app; its RAM is still to measure) or Showrunner's TUI in a plain terminal? And which terminal emulator for the tabs?
4. **Phone access:** is turning on Tailscale SSH on this machine acceptable? What should the ACL be (only the owner's phone, or all of the owner's devices)?
5. **Default switch:** when should `open-session` default to hc: right away, or after a week of side-by-side use?
6. **Existing VS Code sessions:** leave them to finish, or move them? Showrunner's `migrate` only moves its own tmux sessions; for the rest, `claude --resume <id>` in an hc terminal.
7. **Still Showrunner?** Showrunner is now a layer on Herdr, and its phone view is Herdr's. Keep Showrunner for its projects, tasks and diff review, or use Herdr alone?
