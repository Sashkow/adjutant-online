## 1. Listener handover

- [x] 1.1 In `scripts/voice.sh start`, write `taken-over` (time and new folder) before ending a running listener
- [x] 1.2 In `follow`, print `HANDED-OVER` instead of `ENDED` when `taken-over` is newer than this follow's start
- [x] 1.3 Test: start in one shell, follow there, start in a second shell; the first follow prints `HANDED-OVER`

## 2. Finding the target

- [x] 2.1 Add `voice.sh sessions`: one line per `claude` process with its process id, parent shell id, folder, session id and session name
- [x] 2.2 Read each session's title from its transcript for description matching (the skill does the matching from `voice.sh sessions`)
- [x] 2.3 Add `voice.sh teleport <target>`: match by name or id, name ending, tab name, project folder, then description; exactly one match, or the list of candidates for the skill to ask about; never the current session; a tab name that matches a terminal with no `claude` process is reported as `no-session`, apart from other failures
- [x] 2.4 Idle check: the session's state in Claude Code's own registry (`~/.claude/sessions/<pid>.json`) is `idle`
- [x] 2.5 Tests with fake process lists: exact name, "7d", project name, description, several matches, no match, own session, busy target

- [x] 2.6 `voice.sh sessions` also lists named terminal tabs with no Claude Code session (state `no-session`); tabs still named after their shell (`bash`, `zsh`…) are left out
- [x] 2.7 Tests: a named empty tab is listed, a shell-named one is not
- [x] 2.8 Skill step 1: name words in a phrase are always tried with `voice.sh teleport` first, most specific first, even when the phrase also describes the session; the description path runs only when every word gives `no-match`

## 3. Extension types the command

- [x] 3.1 In `vscode-extension/extension.js`, report terminal tab names with their shell process ids to `~/.cache/adjutant-voice/terminals-<extension pid>.json`, kept current on open and close and every two seconds (renames)
- [x] 3.2 Watch `teleport-request.json`; for a request under ten seconds old, find the terminal by shell id, `sendText("/adjutant-online", true)`, delete the request, write `teleport-result.json`
- [x] 3.3 Type only the fixed string; ignore any other field of the request
- [x] 3.4 `voice.sh teleport` waits up to five seconds for the result and prints `sent` or the reason
- [ ] 3.5 Manual test: move between two VS Code terminals with the target tab hidden

## 4. Skills and lines

- [x] 4.1 New `skills/adjutant-teleport/SKILL.md`: argument forms, any wording asking for a move, asking which session only when several match, departure line and `ppwrdown`, the call to `voice.sh teleport`, the stop check before it, failure line, Monitor stop on success
- [x] 4.2 In `skills/adjutant-online/SKILL.md`: the `HANDED-OVER` event (stop the Monitor, say nothing); a spoken move runs the teleport skill with no confirmation; arrival by teleport begins with the usual start sound (`narrate.sh --start`) and says "Teleportation complete. Adjutant online." with no evening greeting
- [x] 4.3 Find the sound files under `sc1-sounds` at run time and skip them silently when missing
- [x] 4.4 Install the skills from the slim checkout on `main`

## 5. Check

- [ ] 5.1 End to end by voice: "Move to …", "Teleport to …" and "Patch me through to …" each move the voice; a single description match moves with no question; several matches are asked about and the chosen one is moved to; the lines and sounds play in order, the old session stays silent
- [ ] 5.2 Failures: a tab with no Claude session says "Unacceptable landing zone."; unknown target, no choice among several matches, busy target, own session and extension not running say "Landing sequence interrupted."; each keeps the voice
- [x] 5.3 `openspec validate adjutant-teleport`
