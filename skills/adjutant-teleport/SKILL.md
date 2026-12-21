---
name: adjutant-teleport
description: Move Adjutant voice mode to another Claude Code session, hands-off. The other session's terminal gets /adjutant-online typed into it by the Adjutant Voice VS Code extension, so it takes the microphone and answers from then on. Use when the user types /adjutant-teleport, or, in voice mode, asks to move, teleport or "patch me through" to another session, naming it (session name, its last characters, tab name, project) or describing what it works on.
argument-hint: "<session name, tab name, project, or description>"
---

# Adjutant teleport: move voice mode to another session

Helper: `{{ADJUTANT_ROOT}}/scripts/voice.sh` (called `voice.sh`). Speaker: `~/.claude/skills/spell/scripts/narrate.sh` (called `narrate.sh`).

The move needs **no confirmation**: it changes no file, and a wrong move is undone by another one. Do not run the "Nuclear missile ready." ritual for it.

## 1. Find the target

The target is what the user named or described: the argument of `/adjutant-teleport`, or the words after "move to", "teleport to", "patch me through to" and the like. Recognition mangles names: "seven D" is `7d`, "gene" may be the project `integrative-gene-expression-analysis`.

1. **Names first, always.** If the phrase holds any word that could be a name (a session name, its last characters, a tab name, a project), go to step 2 with those words, the most specific first ("teleport to psy one in the project psy" → `psy1`, then `psy`). This holds even when the phrase also describes the session. Do not check `voice.sh sessions` first: a name missing from that list may still be a tab, which only `voice.sh teleport` reports. `voice.sh teleport` moves only when exactly one session matches, so trying a word is safe.
2. **Description, only when no word matched** (the phrase has no name, or every name gave `no-match`): run `voice.sh sessions`. Each line has the name, state, project, tab and topic; lines whose state is `no-session` are open tabs with no Claude Code session. Choose the lines the description fits.
   - **Exactly one** fits beyond doubt: it is the target. Do not ask. If it is a `no-session` line, say "Unacceptable landing zone." and the reason on screen.
   - **Several** fit: ask which one, naming them briefly by what tells them apart (their topic, or their last characters: "seven D"), and end the turn. The user's answer chooses. If it chooses none, or says no or cancel, say `narrate.sh --keep "Landing sequence interrupted."` and stop.
   - **None** fits: "Landing sequence interrupted." and the reason on screen.

## 2. Move

Run the departure and the move in **one** command, so a stop said over the departure line still halts it:

```bash
narrate.sh --start; narrate.sh --keep "Teleportation field activated."
for _ in $(seq 100); do [ -e ~/.cache/adjutant-voice/playing.lock ] || [ -n "$(ls ~/.cache/adjutant-voice/narration/pids ~/.cache/adjutant-voice/narration/*/pids 2>/dev/null)" ] || break; sleep 0.1; done
voice.sh stop-requested && { echo STOPPED; exit 0; }
for t in "<name 1>" "<name 2>"; do r=$(voice.sh teleport "$t"); echo "$r"; case "$r" in no-match*) ;; *) break;; esac; done
```

List the name words from step 1, most specific first, or, for a description, the one exact session name chosen from `voice.sh sessions`. The loop stops at the first word that is not `no-match`. Act on the first word of the last result printed. If every word gave `no-match` and the phrase also describes the session, go to step 1.2 with the description and, if one session fits, run this step again with its name, without a second departure line:

| Result | What to do |
|---|---|
| `STOPPED` | Nothing was moved. Say "Teleport aborted." Voice mode stays here. |
| `sent <name>` | Play the power-down sound (below). Stop this session's voice-mode Monitor with TaskStop and leave voice mode: say nothing more aloud; write one line on screen ("Voice mode moved to <name>."). The new session speaks next. |
| `no-session <tab>` | `narrate.sh --keep "Unacceptable landing zone."` The tab runs no Claude Code session; nothing was typed. Reason on screen. Voice mode stays here. |
| `ambiguous <names…>` | Several sessions match: ask which one, as in step 1. |
| anything else (`no-match`, `self`, `busy`, `no-terminal`, `no-extension`, `failed`) | `narrate.sh --keep "Landing sequence interrupted."` and the reason on screen. Voice mode stays here. |

The departure line is spoken even when the move then fails; the failure line follows it.

## The power-down sound

The Protoss power-down sound (`ppwrdown`), heard at the teleporters of the mission *The Jacobs Installation*. It is not part of this repository; play the first copy found and skip it silently if there is none:

```bash
for f in ~/.cache/adjutant-voice/sounds/ppwrdown.ogg {{ADJUTANT_ROOT}}/sc1-sounds/sound/misc/ppwrdown.wav "$(dirname {{ADJUTANT_ROOT}})"/adjutant-online/sc1-sounds/locales/enUS/Assets/campaign/Terran/Terran04/staredit/wav/ppwrdown.ogg; do
  [ -f "$f" ] && { ffplay -nodisp -autoexit -loglevel quiet "$f" || paplay "$f"; } 2>/dev/null && break
done
```

## Typed use

`/adjutant-teleport <target>` works the same with voice mode on. With voice mode off there is no voice to move: say so on screen and do nothing.

## Limits

- Only sessions in VS Code terminals of a window running the Adjutant Voice extension can be reached.
- The target must be idle. If its prompt holds half-typed text, `/adjutant-online` is added after that text; the session then does not switch on, and the user has to clear the line there.
