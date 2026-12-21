## 1. Settle (no install, no code)

- [ ] 1.1 Owner answers design open questions 1–7; update design.md and the specs
- [ ] 1.2 Agree the `no-vscode` → `no-backend` rename with terran-command-center
- [ ] 1.3 After install: measure idle CPU and RAM of hc, the Showrunner TUI and the Herdr desktop app against one VS Code window

## 2. Install (owner-run, after approval)

- [ ] 2.1 `scripts/install-showrunner.sh`: check and print the steps for hc, showrunner (release binary, sha256 checked) and `showrunner herdr install`
- [ ] 2.2 Public-listener check: stop if any sshd listens outside loopback and the tailnet
- [ ] 2.3 Owner runs `tailscale up --ssh`, sets a tailnet ACL that allows only their own devices, and installs the Herdr phone app
- [ ] 2.4 Confirm from outside the tailnet that no new port answers

## 3. Code

- [ ] 3.1 Small `hc` wrapper (Python): `run`, `ls --json`, `send --if idle`, all with argv lists; fake for tests
- [ ] 3.2 `voice-open-session.py`: `--backend hc` / `ADJUTANT_SESSION_BACKEND`, labels, registration matched by `HC_TERMINAL_ID`, `no-backend` exit 3 (`no-vscode` kept as an alias)
- [ ] 3.3 `voice-teleport.py`: read `HC_TERMINAL_ID` from `/proc/<pid>/environ`; send through hc; VS Code path unchanged
- [ ] 3.4 `voice.sh sessions`: merge `hc ls --json` (tab label, Showrunner ref, status) with the registry and the VS Code reports
- [ ] 3.5 Unit tests with a fake hc: opened, no-backend, teleport to an hc target, busy target, shell-only hc tab, Showrunner ref listed
- [ ] 3.6 Skill wording in adjutant-teleport and adjutant-online: "terminal tab", not "VS Code tab"

## 4. Other repositories

- [ ] 4.1 terran-command-center `CLAUDE.md` line 23 and the `delegate-changes-from-command-center` change: `no-backend` (3)
- [ ] 4.2 adjutant-online-brew: record in PARITY.md that the hc backend is Linux-only for now

## 5. Check

- [ ] 5.1 Live: open-session through hc; the session shows in Showrunner, in Herdr and on the phone
- [ ] 5.2 Live: teleport from a VS Code session to an hc session and back
- [ ] 5.3 Live: phone over Tailscale SSH types into a session; from off the tailnet it cannot connect
- [ ] 5.4 `openspec validate sessions-in-showrunner`
