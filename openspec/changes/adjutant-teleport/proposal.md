## Why

Voice mode lives in one Claude Code session. To move it, the owner has to go to the other session's terminal and type `/adjutant-online`. Asking the voice session to pass voice mode on does not work: the target receives the request as a message from a peer session, not from the owner, and rightly refuses to switch on a microphone because another session said so. The owner wants a hands-off move: only the first session is started by hand, and after that the Adjutant sends herself from session to session on a spoken command, without the owner touching the keyboard or the other tab.

## What Changes

- A new skill, `/adjutant-teleport <target>`, moves voice mode to another session. The target may be given as a session name or id (`integrative-gene-expression-analysis-7d`, `7d`), a terminal tab name, or a description of what the session is working on ("the gene project", "the radio session").
- While voice mode is on, any spoken request to move runs the same skill: "Move to <session>", "Teleport to <session>", "Patch me through to <session>", with the session named or described. If exactly one session matches, the move goes ahead at once; only when several match does the Adjutant ask which one.
- The move is carried out by the `adjutant-voice-notify` VS Code extension, which types `/adjutant-online` and Enter into the target's terminal. The target therefore receives an ordinary typed command, as if the owner typed it, and no session has to trust a message from another. The tab may stay hidden; nothing has to be clicked.
- The departing session says "Teleportation field activated.", plays the Protoss power-down sound (`ppwrdown`, used by the teleporters in the Jacobs Installation mission), and leaves voice mode without saying anything else.
- The arriving session begins with the usual voice-mode start sound, as when voice mode is switched on, and then says "Teleportation complete. Adjutant online." in place of the usual opening line.
- If the target tab runs no Claude session, nothing is typed into it and the Adjutant says "Unacceptable landing zone." Every other failure (no match, no choice made among several matches, a busy target, the current session, no answer from the extension) is announced with "Landing sequence interrupted." In both cases the voice stays where it is and the reason is shown on screen.
- **No confirmation ritual for this action.** A move is not on the list of risky requests: if the wrong session is chosen, the voice is moved back with one more sentence, and nothing is lost.
- `voice.sh` tells a session whose listener was taken over by another session apart from a listener that died: the old session's `follow` prints `HANDED-OVER`, and the session leaves voice mode quietly instead of reporting `ENDED`.

## Capabilities

### New Capabilities
- `voice-teleport`: moving voice mode from one Claude Code session to another by a spoken request or the `/adjutant-teleport` skill, how the target is found, how it is woken, what is said and played on both sides, and what happens when the move fails.

### Modified Capabilities
- `voice-mode`: the "switched on twice" case becomes a quiet handover instead of a reported failure, and the confirmation requirement names the move as a request that needs no confirmation.

## Impact

- `vscode-extension/extension.js`: watches a request file, finds the terminal whose shell is the parent of the target `claude` process, and calls `terminal.sendText("/adjutant-online")`.
- `scripts/voice.sh`: a `teleport <target>` command that resolves the target and writes the request file; `start` marks a takeover so the old `follow` prints `HANDED-OVER`.
- `skills/adjutant-teleport/SKILL.md` (new) and `skills/adjutant-online/SKILL.md` (the `HANDED-OVER` event, the arrival line, the spoken move). Skills are installed from the slim checkout on `main`.
- Sound file `ppwrdown.ogg` from `sc1-sounds/locales/enUS/Assets/campaign/Terran/Terran04/staredit/wav/`. `sc1-sounds` is ignored by git, so the skill finds it at run time and stays silent where it is missing.
- Works only for sessions running in VS Code terminals of the same window as the extension.
