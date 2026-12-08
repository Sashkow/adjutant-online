## Context

Voice mode (`skills/adjutant-online`, `scripts/voice.sh`) runs one microphone listener for the whole machine. A session takes part by running a Monitor on `voice.sh follow`. `voice.sh start` ends any running listener and starts a new one, so the newest session takes the microphone. The old session's `follow` then prints `ENDED the listener has stopped`, which the old session reports as a failure.

An idle Claude Code session acts only when it gets a turn. The only remote way to give it one today is a message from a peer session, and a session treats such a message as information, not as the owner's instruction. Asked by a peer to switch on a microphone, it refuses. That refusal is correct and must not be worked around by persuading the target to trust peers.

All sessions of interest run in VS Code integrated terminals (`code → bash → claude`), in the same window as the `adjutant-voice-notify` extension.

## Goals / Non-Goals

**Goals:**
- Move voice mode to another session hands-off: spoken or by skill call, with no typing in the target and no change of tab.
- The target receives the owner's command, not a peer's request.
- Matching sound and lines from StarCraft on both sides.

**Non-Goals:**
- Sessions outside VS Code (plain terminals, cloud sessions, other machines).
- A target that is busy or has a half-typed prompt: the move is refused, not queued.
- Making sessions trust each other's messages.

## Decisions

### 1. Wake the target by typing into its terminal

The extension calls `terminal.sendText("/adjutant-online", true)` on the target's terminal. To Claude Code this is indistinguishable from the owner typing the command, so the target runs the skill as its own owner's request.

Alternatives considered:
- *Peer message with proof* (a ticket plus the `HEARD` line from the listener log): still asks the target's model to judge a peer, which is the step that refused. The log can also be written by any session of the same user, so the proof is weak.
- *Standby sessions* (every session follows the listener silently and an owner file says who answers): needs each target prepared by hand once, which the owner ruled out.

The text sent is always the fixed string `/adjutant-online`. The extension never sends text taken from the request file, so the request file cannot be used to type arbitrary commands.

### 2. Finding the target

`voice.sh teleport <target>` resolves the target to one `claude` process:

1. Read Claude Code's session registry (`~/.claude/sessions/<pid>.json`: name, session id, folder, state) and, for each live session, its parent shell's process id.
2. Match in order: exact session name or id; the last characters of a session name ("7d"); the VS Code terminal tab name (the extension reports the tab names with their shell process ids); the project folder name; then a part of the project or session name. A description is matched by the skill itself, which reads `voice.sh sessions` (name, state, project, tab and the session's title).
3. If exactly one session matches, it is the target. This holds for a description too: a single sure match moves at once. If several match, the Adjutant names them aloud (short names only) and asks which one is meant; the candidates are also shown on screen. The owner's next phrase chooses one; a refusal or no choice ends the move with "Landing sequence interrupted." The question is a choice of target, not the nuclear confirmation, so a plain name or "the first one" is enough. The current session is never a target. A tab name that matches a terminal with no `claude` process in it is refused as `no-session`; `/adjutant-online` is never typed into a plain shell.

The session names shown by ListAgents ("integrative-gene-expression-analysis-7d") are reused, so spoken and listed names agree.

### 3. Handing over the request

`voice.sh teleport` writes `~/.cache/adjutant-voice/teleport-request.json` with the target shell's process id and a time. The extension watches that file (as it already watches the hook event folder), finds the terminal whose `processId` equals the shell id, checks that the request is under ten seconds old, sends the command, deletes the file, and writes `teleport-result.json` (`sent` or a reason). `voice.sh teleport` waits up to five seconds for the result.

### 4. Busy or half-typed targets

The extension can send keys but cannot read the prompt line. Before sending, `voice.sh` checks that the target is idle, from the state Claude Code itself keeps for each session in `~/.claude/sessions/<pid>.json` (`idle` or `busy`). That registry also gives each session's name, id and folder, so it is the list sessions are matched against. A target with a half-typed prompt cannot be detected; the typed command would be appended to the draft. This is accepted and written in the skill: the owner should not leave drafts in sessions they move the voice to. The extension does not clear the line first, because that would delete the owner's draft.

### 5. The old session leaves quietly

`voice.sh start` writes `taken-over` with the new session's folder before ending the old listener. The old `follow` prints `HANDED-OVER` instead of `ENDED` when that file is newer than its own start. The old session then stops its Monitor and says nothing more: its departure lines were spoken before the move.

### 6. Sound and lines

| Moment | Who | Sound | Line |
|---|---|---|---|
| Departure | old session | `ppwrdown.ogg` after the line | "Teleportation field activated." |
| Arrival | new session | the usual voice-mode start sound (`narrate.sh --start`) before the line | "Teleportation complete. Adjutant online." |
| Target tab has no Claude session | old session | none | "Unacceptable landing zone." |
| Any other failure | old session | none | "Landing sequence interrupted." |

"Teleportation field activated." is on-screen text from the SC1 mission *The Jacobs Installation*, where `ppwrdown` plays at the teleporters. "Adjutant online." is her sign-on line; "Teleportation complete." follows the pattern of her alerts ("Research complete."). "Unacceptable landing zone." and "Landing sequence interrupted." are her Terran alerts for a building that cannot land. The first is kept for a target tab with nobody to receive her (no Claude session); the second covers every other failure. The arriving session knows it arrived by teleport because `voice.sh start` finds `teleport-request.json` for its own shell: the evening greeting is not spoken then, and the once-a-day greeting file is left untouched.

### 7. No confirmation

A move changes no file and is undone by a second move, so it is not a risky request. The spoken move and `/adjutant-teleport` run at once. The departure line is still spoken before the command is sent, so a `STOP` said over it halts the move.

## Risks / Trade-offs

- [A half-typed prompt in the target gets the command appended] → idle check, and the skill tells the owner; no clearing of the line.
- [Recognition picks the wrong session] → a near match is refused and shown, and a wrong move is undone by another move.
- [The extension is not running or the session is outside VS Code] → `teleport-result.json` does not appear within five seconds; "Landing sequence interrupted." and the reason on screen.
- [Two VS Code windows each with the extension] → each extension only answers for its own terminals; the one that owns the shell id writes the result.
- [Typing into terminals is a strong ability] → the extension types only the fixed string, only into terminals of the same window, and only on a fresh request file.

## Open Questions

- Should "Adjutant online." in the arrival line use the prepared melody of her sign-on, if the speaker has one?
