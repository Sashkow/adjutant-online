## Context

`say.js --priority --alert` already prepends "Priority alert!" (or a stressed "Увага!") only when `readingInProgress()` is true: an ordinary (non-priority) speaker of another process holds the turn, or a `read-aloud.sh` reading is alive. Everything else that said the words did so as fixed text: the extension's `announce()`, the clear-speech failure frame, the narration failure phrase, the Ukrainian "Увага, халепа:", and the voice-mode rules for a needs-owner report or an owner-only question.

## Goals / Non-Goals

**Goals:** the words mean only "this cuts into what you are listening to"; one place decides.
**Non-Goals:** changing what counts as a reading in progress; changing the relay's queue; changing the trouble lines ("Your forces are under attack.") or the call-out delivery of "Увага!".

## Decisions

**1. The speaker decides, callers never write the words.** Callers mark a line urgent with `--priority --alert`. `withAlert` stays as it is, including its "already opens with the words" guard, which now only protects against a stray hand-written opening.

**2. The extension passes `--alert`.** `run()` gets an `alert` flag and adds `--alert` beside `--priority`. A line queued with `wait` (no priority) cannot cut anything, so `--alert` is not sent for it. `announce()` opens every line with "Message from <source>." (Ukrainian "Повідомлення від проєкту <source>." / "Повідомлення з іншого проєкту."), a bare machine line with nothing, and strips a leading "Priority alert"/"Увага" from the reworded body for every line. A Ukrainian "Увага, халепа: …" becomes "Халепа: …".

**3. Urgent lines of a session go through `say.js`, also inside a narrated task.** A needs-owner report and an owner-only question are spoken with `say.js --priority --alert --double-beep "…"`. Inside a narration this cuts into the narration's own line if one is playing (and then the words are said, the narration resumes); between lines it is spoken plainly. `narrate.sh` is not given a priority option: the narration's own lines are the reading, not an interruption of it, so a narrated failure is just "[Thing] failed." with the detail.

**4. Failure phrasing.** Clear-speech Table A's failure frame becomes "[Thing] failed." then the detail; Ukrainian "Халепа: … не вдалося.".

**5. `turn-outcome-lines` (unarchived, all tasks done).** Its delta specs for `notification-source`, `machine-warnings`, `tab-lines` and `turn-outcome-lines` are reworded to the new rule, so whichever of the two changes is archived last leaves the specs consistent. Its own requirements are otherwise untouched. Both changes carry the same text for the `notification-source` requirement "A notification opens with its urgency and its source" (this change's copy includes the machine-warning sentence and scenarios), so they can be archived in either order.

## Risks / Trade-offs

- [A failure heard with nothing reading no longer sounds urgent] → the trouble lines of `turn-outcome-lines` and the word "failed" carry it; the owner asked for this.
- [An ordinary short answer line being spoken also counts as "a reading in progress"] → unchanged existing rule of `readingInProgress()`; an urgent line that cuts any line in progress is announced as such.
- [Through the relay, `say.js` runs inside the relay with `--alert`] → the same rule applies there, since the relay's readings hold the turn as ordinary speakers.
