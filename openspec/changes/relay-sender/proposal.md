## Why

The message relay (`terran-command-center`, change `message-relay`) plays every session's lines in order, but only if the speakers hand their lines to it, tagged with where they come from.

## What Changes

- `say.js` tags each line (`--kind`, `--task`, `--session`; project from the `--position` folder's git top level; `origin`, `--variant`, lead and topic as before) and hands it to the relay socket `~/.cache/adjutant-voice/relay.sock`. If no relay answers, or `ADJUTANT_RELAY=off` (set by the relay for its own speaker runs), it speaks as before. Without `--kind`, a priority line is a conclusion (an alert with `--alert`) and any other is an answer.
- `narrate.sh` takes `--kind` and `--task`, tags plain lines `progress` and `--keep` lines `answer`, and keeps its state per session (`narration/<session>/`, session from `CLAUDE_CODE_SESSION_ID`), so one session's `--start` no longer ends another's queued lines.
- A `UserPromptSubmit` hook (`skills/adjutant-online/scripts/focus-hook.sh`) sends `focus` with the session's project when a request is typed; `relay-send.mjs` sends focus, brief, stop and status controls.
- The voice-mode skill sets focus from the project of each spoken request (using the relay's roster) and answers a long-briefing question with `brief`.

## Impact

`src/node/relay.ts` (new), `src/node/say.ts`, `skills/spell/scripts/narrate.sh`, `skills/spell/scripts/relay-send.mjs` (new), `skills/adjutant-online/` (skill text and hook), `scripts/install-skills.sh` (installs the second hook). With no relay running nothing sounds different. Built as part of `message-relay` task group 5; not yet committed or archived.
