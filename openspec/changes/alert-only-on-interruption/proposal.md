## Why

The owner (2026-12-21): "I want priority alert only being said when narration or spell or other long form is interrupted by a notification message or other short urgent form". Today "Priority alert!" is also a fixed opening: every failed task or question notification opens "Priority alert from <source>!", a narrated failure is "Priority alert! … failed.", and a `Report: needs-owner` relay or an owner-only question opens with it. Heard all day, the words stop meaning anything; they should mean "I am cutting into what you are listening to".

## What Changes

- **BREAKING** (behaviour): "Priority alert!" ("Увага!" in Ukrainian) is spoken only when a short urgent line (a failure or question notification, a needs-owner report, an owner-only question, a machine alert) cuts into a long reading in progress (a narration, a spell reading, a slow reading, a briefing). With nothing being read, the urgent line is spoken without it.
- The decision is made in one place: the speaker (`say.js --priority --alert`), which already adds the words only when a reading was interrupted (`withAlert` in `interrupt.ts`). No caller writes the words itself.
- The VS Code extension opens every notification with "Message from <source>." ("Повідомлення від проєкту <source>."); a failure or a question is passed to the speaker with `--alert`. A bare machine alert has no opening words of its own. Alert words a reworded message already opens with are removed, so they are never said as a fixed opening.
- The skills (adjutant-online, spell core/narrate/ukrainian/clear-speech card, clear-speech and its references) drop "Priority alert! … failed." and "Увага, халепа:" as phrasings; a needs-owner report and an owner-only question are spoken with `say.js --priority --alert`, also inside a narrated task.
- The specs `notification-source`, `reading-interruption`, `peer-talk`, `phone-voice` and `cross-session-speech` say the new rule. The in-progress change `turn-outcome-lines` has its delta specs brought into line, so archiving it later does not bring the fixed opening back.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `notification-source`: the opening words no longer carry urgency; "Message from <source>." for all.
- `reading-interruption`: "Priority alert!"/"Увага!" is added by the speaker only when an urgent line cuts into a reading.
- `peer-talk`: a needs-owner report is spoken through the interrupt path, not with a fixed opening.
- `phone-voice`: the `spell` example rewording has no alert words.
- `cross-session-speech`: an owner-only question is spoken through the interrupt path.

## Impact

- `vscode-extension/messages.js`, `extension.js`, `README.md` and their tests.
- `skills/adjutant-online/SKILL.md`, `skills/spell/{core,narrate,ukrainian,clear-speech-card}.md`, `skills/clear-speech/SKILL.md`, `skills/clear-speech/references/adjutant-style.md`, `phone/README.md`.
- `src/node/say.ts` is unchanged in behaviour (its usage text now says "only if it cuts into a reading"; edited by the tab working on `--help`).
- terran-command-center: its speaker already passes `--alert` for a line of kind `alert`; nothing has to change there.
