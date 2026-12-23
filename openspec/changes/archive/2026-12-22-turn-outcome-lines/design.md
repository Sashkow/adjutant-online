## Context

The Adjutant Voice extension announces a finished Claude Code turn from a Stop-hook event (`vscode-extension/extension.js`, `handleEvent`). It takes the first paragraph of the final message (`claudeMessage`), rewords it with a Haiku call through `claude -p` (`rephrase.js`), and speaks "Message from <source>." or "Priority alert from <source>!" followed by that sentence (`announce` in `messages.js`). Today the only alert among turns is one that ends with a question.

The borrowed project classifies the final message into thirteen classes with Haiku at temperature 0 and stays silent when the classifier fails. It reads context pressure from the transcript's last usage record, without a model, once per session.

The owner chose five lines and fixed three constraints: the nuclear lines and "Unacceptable landing zone." keep their present meanings; the trouble lines stay rare; an unsure judgement falls back to the ordinary sentence.

On 2026-12-18 the owner added, by voice, five lines about the machine (processors, memory, battery, two levels of heat) and moved the context warning from 80 % to 50 % of the window. Nothing in the project measures the machine today. The owner's laptop runs Linux with twelve processors, 16 GB of memory, one battery (`BAT1`) and these temperature sources: `coretemp` (package and cores, recommended maximum and critical both 100 °C) and ACPI thermal zones with critical trip points, the processor's (`TCPU`) at 110 °C.

The clear-speech skill already uses three of the ten lines as stand-ins for a shortage, with other meanings: "Not enough minerals." for credits, tokens, money and quota; "Additional supply depots required." for memory, disk and storage; "Insufficient vespene gas." for rate limit, power, battery and computing power (`skills/clear-speech/SKILL.md`, the spell card, and the extension's packaged copy that the rewording call reads). The style guide records that this mapping is "Claude's reading, not the owner's wording". "Not enough energy." and the two heat lines are used nowhere. In the game, minerals and gas are what is spent to build, and energy is what a caster spends; the owner's meanings are his own and replace the game's here.

## Goals / Non-Goals

**Goals:**
- The kind of outcome is heard in the first words after the source.
- A wrong or missing judgement costs nothing: the notification is then exactly today's.
- The two trouble lines are heard seldom enough to keep their alarm.
- The lines mean one thing everywhere the Adjutant speaks (twelve lines; one of them has two uses of the same kind).
- A machine warning is heard while it still matters, and seldom enough to be believed; the critical heat line is kept for the truly bad case.

**Non-Goals:**
- A line for permission prompts, the other eight classes, tmux gating.
- Shaping any line to the owner's recordings, and prepared recordings for these lines (dropped by the owner on 2026-12-18, decision 14). The two nuclear lines keep theirs.
- Outcome lines for tasks and terminal commands; their exit code already says how they ended.
- Changing when a turn is announced.
- Acting on a machine warning (stopping a process, suspending the laptop): the voice only reports.
- Machine warnings on macOS or Windows, or while no VS Code window is open.
- Detecting a call, or silencing any line during one (the owner's answer: no).
- A game line for credits, quota or rate limits (the owner's answer: they stay plain).
- Network and graphics-card readings.

## Decisions

### 1. Both places: the notification speaks the lines, the style guide fixes their meaning

The end-of-turn notification is the only place that sees every finished turn, so the judging and the speaking live there. The style guide and the spell card get a short table of the five lines and their meanings, because narration (`narrate.md`, "A step finished well: her alerts for research, an upgrade or an add-on being complete") and voice mode may already pick "Research complete." or "Upgrade complete." freely; without the table the same line would mean a code change in one place and any finished step in another.

Alternative: style guide only, leaving the choice to whichever session speaks. Rejected: an ordinary session that is not in voice mode never reads the style guide at the end of a turn, so nothing would be heard.

### 2. A separate judging call beside the rewording call

A new module `outcome.js` runs `claude -p --model <rephraseModel>` with a fixed system prompt and the final message (cut to its last 2,000 characters, code blocks removed). The reply must be exactly one word: `research`, `upgrade`, `forces`, `base` or `none`. It starts at the same moment as the rewording call, so the notification is not later than today.

Alternative: one call that returns both a class and the reworded sentence. Rejected: the rewording prompt is tuned to return one line and nothing else, and `accept` checks that line; a second output field would weaken both. The rewording call also sees only the first paragraph, while the outcome is often in the last one.

Alternative: a rule without a model (words such as "fails", "regression"). Rejected for the four judged lines: "the test no longer fails" and "the test still fails" differ by one word. A rule is used only as a guard, see decision 4.

`claude -p` has no temperature option, so the borrowed project's "temperature 0" cannot be copied. The one-word reply and the guards of decision 4 are what keep the judgement steady.

### 3. Unsure means silent

The line is spoken only when the reply is exactly one of the four class words. Anything else gives no line: the call is switched off (`adjutantVoice.outcomeLines`, default on), `claude` is missing, the call fails or takes longer than the rewording call's limit, the reply is `none`, or the reply is any other text. The prompt tells the judge to answer `none` when the message fits no class clearly, reports only progress, or asks the owner something. No failure of this call is shown or spoken.

### 4. Keeping the trouble lines rare

Three guards, all after the judge:
- **Evidence in the message.** `forces` or `base` is accepted only if the final message contains a failure word (fail, failing, broke, broken, regression, error, no longer, and their Ukrainian counterparts are not needed, see decision 6). Otherwise the result becomes `none`.
- **`base` needs "before".** The prompt gives `base` only when the message says that something which worked or passed before this work now does not. A failure of newly written work is `forces`. In doubt between the two, `forces`.
- **Not twice in a row.** The last trouble line spoken for a session is remembered (a small file per session id beside the event spool). If the next announced turn of that session gets the same trouble line, it is announced as an ordinary priority alert without the line. A turn with another outcome clears the memory.

A trouble line makes the notification an alert, so it opens "Priority alert from <source>!".

### 5. Where the line stands

`<opening> <outcome line> <ordinary sentence>`: "Message from shop api. Research complete. The parser drops the last token of each line." The ordinary sentence stays, because the line alone says nothing about what was researched or what broke. The owner confirmed this order on 2026-12-18: the outcome line goes at the start, before the closing sentence.

A turn that ends with a question for the owner gets no calm line ("Research complete." before a question would say the work is over); a trouble line is still allowed there.

### 6. Ukrainian turns get no game line

Game lines are English only everywhere in this project (`narrate.md`). A turn whose message is Ukrainian is announced as today. Its context warning is a plain Ukrainian sentence: "Контекст сесії заповнено наполовину."

### 7. The context warning

At each Stop event the extension reads the last assistant record of the transcript that has a `usage` field and adds `input_tokens`, `cache_read_input_tokens` and `cache_creation_input_tokens`. When the sum is at least 50 % of the window (the owner's figure; it was 80 % in the first draft and in the borrowed project), "Additional supply depots required." is spoken once for that session id (a marker file; markers older than a week are deleted).

The window is the session's real one (the owner's answer, 2026-12-18): it is read for each session from Claude Code's own figures or from the model id. The transcript's model id was checked on 2026-12-18 and carries no window marker, so task 10.1 looks for the figure elsewhere (what Claude Code passes to hooks and to the status line, its session files, a table of known model ids). Only when the window cannot be found is it assumed, and then as 400,000 tokens (`adjutantVoice.contextWindowTokens`, default 400,000; the owner's sessions run a 400,000-token window). The earlier rule stays as a last guard: a session whose usage is already above the assumed window must have a larger one, and is measured against 1,000,000.

The warning does not wait for a turn of `minimumSeconds`: it is about the session, not the turn. It does obey the other quiet rules (a turn started by another session, a turn that started a reading); when one of them holds, the warning waits for the next turn. When the same turn is also announced, the warning is the last sentence of that notification; otherwise it is a notification of its own: "Message from shop api. Additional supply depots required."

With the threshold at 50 %, the size of the window matters more than before, which is why it is read and not guessed: half of an assumed 200,000 is 100,000 tokens, a quarter of the owner's real window.

The card's present use of this line for memory running short ends with this change (decision 13). The line has two meanings, both the owner's: a session's context is half full, and a disk has less than 1 GB free (decision 16).

### 8. Machine warnings are measured by a watcher in the extension

A new module `machine.js` reads the machine every ten seconds while the extension is active. The extension is the one part of the project that runs all day without a session; the speaker program runs only while it speaks, and the voice-mode listener only in voice mode.

Several VS Code windows each run the extension, so one of them holds a lock file beside the event spool and is the watcher; the others check once a minute whether the holder is still alive and take over if it is not. The episodes (decision 10) are kept in a small state file, so reloading a window does not repeat a warning.

Alternative: check the machine only when a turn ends. Rejected: a turn may be an hour away, and the battery and the critical heat cannot wait.

Alternative: a separate background service. Rejected: one more thing to install and keep alive, for five lines.

On a system without these files (macOS, Windows, a desktop without a battery) each reading that is missing is simply never true, and nothing is spoken about it. One switch, `adjutantVoice.machineWarnings` (default on), turns all five off.

### 9. What is read, the thresholds, and how long a condition must last

| Line | Reading | Begins when | Must last | Has cleared when |
|---|---|---|---|---|
| "Not enough minerals." | `/proc/pressure/cpu`, the `some avg60` figure: the share of the last minute in which some work waited for a processor | at least 50 % | 60 s | below 20 % for 2 minutes |
| "Insufficient Vespene gas." | `/proc/meminfo`: `MemAvailable` as a share of `MemTotal` | below 8 % (about 1.3 GB here) | 30 s | above 15 % for 2 minutes |
| "Not enough energy." | `/sys/class/power_supply/BAT*/capacity` and `status` | 5 % or lower and `Discharging` | one reading | charging, or 10 % or higher |
| "Heat exceeding recommended level." | `coretemp` package temperature against its `temp1_max` (100 °C here) | not fixed yet: set from the measurement of a real build (task 8.2); the line is not spoken until then | 60 s, also to be confirmed by the measurement | a figure 10 °C below the begin figure, for 2 minutes |
| "Heat level critical: shutdown imminent." | every ACPI thermal zone that has a `critical` trip point, against that trip point (110 °C for the processor here) | within 5 °C of the critical trip: 105 °C | 10 s | 15 °C below the critical trip for 2 minutes |

The lower heat figure is deliberately left open (the owner's answer, 2026-12-18): the first draft's 90 °C for a minute is not to be fixed before a real build has been measured, because this processor is allowed to run near its limit under ordinary heavy work. Until `adjutantVoice.machine.heatBegin` has a value the line is silent; whatever value it gets must stay below the critical line's threshold.

"Not enough energy." is said once, at 5 %, with no repeat lower down (the owner's answer). Nothing detects a call, and no machine line is silenced during one (the owner's answer).

Why these readings:
- **Processor pressure, not load average or use.** A machine can be 100 % busy and still serve everything on time; "not enough CPU to do something" is exactly what pressure measures. The figure is already a one-minute average, and it must stay high for a further minute. Where the pressure file is missing, the one-minute load average above twice the number of processors is used instead.
- **Available memory, not free memory.** `MemAvailable` counts what can be handed out without swapping. This laptop has a large swap, so memory pressure would speak only after it has already become slow.
- **Battery on one reading.** The figure does not spike, and at 5 % there is no minute to spare.
- **Two different sources for the two heat lines.** `coretemp` cannot read above its own limit (100 °C), where the processor slows itself down; that is hot, not a shutdown. The firmware switches the machine off at the ACPI critical trip, 10 °C higher. Taking the critical line from the trip points keeps it for the case where a shutdown really is expected, and leaves 15 °C between the two lines. Zones whose trip point is absent or nonsense (the wireless card reports a negative limit) are skipped.

The begin and clear figures are settings (`adjutantVoice.machine.*`), with these defaults.

Alternative for critical heat: `coretemp` at its critical figure. Rejected: on this processor critical equals the recommended maximum, so every heavy build would be "Shutdown imminent."

### 10. Each line is spoken once per episode

An episode begins when a condition has lasted its time and ends when it has cleared (the last column above; the gap between "begins" and "cleared" stops a reading that hovers at the threshold from starting a new episode each minute). The line is spoken once at the beginning of an episode. A new episode of the same line within 30 minutes of the last time it was spoken is silent; for critical heat the minimum is 5 minutes, and for the battery there is none, because its episode ends only on charging.

While a critical-heat episode lasts, the lower heat line is not spoken: the worse line has said it.

Alternative: once per turn, or once per session. Rejected: the machine's state belongs to no session, and five open sessions would say it five times.

### 11. Spoken on their own; two of them interrupt

A machine warning never rides on an end-of-turn notice. It is put on the extension's queue at the moment its episode begins, is not reworded (it is a fixed line; no model call), and is spoken in the default voice, not in a project's variant.

- "Heat level critical: shutdown imminent." and "Not enough energy." are alerts: they open with "Priority alert!" and interrupt a reading in progress, as a failure does today. The critical heat line also goes to the front of the queue.
- The other three open with nothing and wait for the voice to be free.

No source is named: a warning is about the machine, not about a project. This is the one change to `notification-source`.

All five are English whatever language the sessions speak; game lines are English only (decision 6), and a machine warning has no message whose language it could follow.

### 12. The meanings are recorded once, for all the lines

The style guide gets one table: the five turn-outcome lines, the five machine lines and the two tab lines (decision 15), each with its meaning and where it is spoken. The spell card carries the short form. The rule is the same for both groups: no skill uses a listed line for anything else. A skill may still say such a line for its listed meaning (a narrated build that is starved of processor time may say "Not enough minerals."), but the watcher is what normally speaks it.

### 13. The old stand-ins for a shortage go

The three stand-ins in `skills/clear-speech/SKILL.md` are replaced by the owner's meanings: minerals for processor time, Vespene gas for memory, energy for the battery, supply depots for a session's context. The worked example "We are out of API credits." → "Not enough minerals." becomes "Insufficient credits.". The frames "Not enough [thing]." and "Insufficient [thing]." stay for every other shortage, with the real thing named. The packaged copy in the extension follows, so the rewording call stops turning a notification about tokens or quota into "Not enough minerals.".

Alternative: keep both meanings and let the context tell them apart. Rejected: the owner would hear "Not enough minerals." and not know whether to look at the processor or at the bill.

### 14. Four lines get a fixed pronunciation; no line is shaped to the owner's recordings

The first plan was to shape "Not enough minerals." and "Not enough energy." to the owner's own recordings, and the other eight lines to the manner of those two. On 2026-12-18 the owner dropped it: "Abandon mimicking my recordings, try your intonation tools and try typing the word differently for the voice model so change pronunciation." What the voice got wrong in these lines was the words, not the melody, so the words are fixed and the melody is left to the voice.

The owner then listened to spellings through the speaker and approved these, each written as phonemes in the `[[…]]` clause form the Piper engine already accepts (`phonemeIds` in `src/tts/engines/piper.ts`; "Where was I?" is written this way in `interrupt.ts`):

| Line | Spoken as | What it fixes |
|---|---|---|
| "Research complete." | `[[ɹˈiːsɜːtʃ kəmplˈiːt]]` | stress on the first syllable: "REE-search" |
| "Upgrade complete." | `[[ˈʌp ɡɹeɪd kəmplˈiːt]]` | a clear "p"; stress on "up" only, as two parts. Preferred to the single word `ˈʌpɡɹeɪd` |
| "Not enough energy." | `[[nɑːt ɪnˈʌf ɛnˈɜːdʒi]]` | stress on the second syllable, with the vowel of "urgent" |
| "Not enough minerals." | `[[nɑːt ɪnˈʌf mɪnˈɜːlz]]` | "min-URLS": the vowel of "urgent", stressed. Rejected: "MIN-rals", "min-rolls", "min-ROLLS" |

The fifth fix is in the text: the critical heat line is written "Heat level critical: shutdown imminent.", with a colon, so the voice says it as one line and not as two sentences. The other lines were not changed or reviewed.

**Where they live.** A table of line pronunciations in `src/tts/text.ts`, beside `RESPELLINGS`: a sentence that is exactly one of these lines (whatever its capitals, with its closing full stop) is replaced by its phoneme clause before the text goes to the voice. It is in the shared text preparation, not in the extension or a skill, so the line sounds the same wherever it is spoken: a machine warning, an outcome line inside a notification (where it is a sentence of its own after the opening words), a narration, a reading. Callers keep writing the plain words.

- **Whole sentences only.** "Upgrade complete." is replaced; the word "upgrade" inside another sentence is not, and keeps today's respelling.
- **Before the respellings.** `RESPELLINGS` turns "upgrad" into "ubgrad" (the fix of 2026-11-30 for a silence after the word), which is what made the "p" soft in this line. The table is applied first, so for this line the phonemes replace that respelling; task 7.3 checks that the silence does not come back.
- **The store of finished lines.** `VOICE_VERSION` is raised, so renderings made with the old pronunciation are not reused.

**What is taken back.** Group 7 of the first plan was already built: `src/node/lines/not-enough-minerals.wav` and `not-enough-energy.wav`, their entries in `PREPARED_LINES` (`speak.ts`) and in `LINES` (`scripts/shape-line.py`). A prepared recording is played in place of a fresh rendering, so while those two files exist the new phonemes would never be heard for these lines. They are removed (task 7.5). The owner's recordings stay in `reference/owner-deliveries/`, ignored by git, as material only; nothing is measured from them.

The two nuclear lines keep their prepared recordings with the game's melody. "Your intonation tools" (the pitch shaping of `shape-line.py`, without his recordings as the reference) are not applied to any of these lines by this change.

Settled by the owner on 2026-12-18: no line gets a shaped melody unless one still sounds wrong to him; the four words keep their ordinary pronunciation inside other sentences, only the fixed lines have the approved one; the lines not yet reviewed by ear ("Your forces are under attack.", "Your base is under attack.", "Additional supply depots required.", "Insufficient Vespene gas.", the two heat lines, the two tab lines) were heard by him the same day (task 8.1), and he asked for no fix.

Alternative: add the words to `RESPELLINGS` as plain respellings ("min-urls"). Rejected: the owner approved exact phonemes by ear, and a respelling leaves the stress to the voice's dictionary.

Alternative: put the phoneme clauses into the callers (the extension's fixed lines, the style guide). Rejected: every place that speaks a line would have to carry them, and a skill writing the plain words would get the old pronunciation.

### 15. The tab lines are triggered in the command center and spoken with this project's speaker

"Add-on complete." (main has opened a comm tab) and "Abandoning auxiliary structure." (a comm tab was closed) are spoken by the session that does the opening or closing. That session is following terran-command-center's CLAUDE.md, "Tabs": it runs `voice.sh open-session … --after <main>` and registers the tab with `--kind comm`, or runs `voice.sh close-session` and `tabs remove`. It is the only party that knows the tab's kind: adjutant-online's `open-session` and `close-session` open and close any session and know nothing of main, comm and scv, and the extension sees no tabs registry.

So the trigger is two steps in that file, and the speaking is this project's speaker, as the teleport skill does it: `narrate.sh --keep "Add-on complete."` after `open-session` has printed the new session's name and the tab is registered; `narrate.sh --keep "Abandoning auxiliary structure."` after `close-session` has printed `closed` and before or after `tabs remove`. A line sent with `narrate.sh` has no opening words and is not reworded, which is what the owner asked for.

Any session that opens or closes a comm tab says the line (the owner's answer, 2026-12-18). A session that holds the voice (voice mode is on in it) says the line alone. A session that does not hold the voice says who is speaking first: "Message from <sender>. Add-on complete.", where the sender is the session's own name, sent as one piece with the double beep (`say.js --double-beep "Message from <sender>. Add-on complete."`), the same form a reply from another session already takes. It is one piece because a separate announcement leaves a silence before the line (`core.md`).

The tab's name is not spoken after the line; it is on screen only (the owner's answer).

Alternative: make `voice.sh open-session` and `close-session` speak when given a flag such as `--kind comm`. Rejected: it puts the command center's vocabulary into this project's scripts for no gain; the calling session must pass the kind either way.

Alternative: the extension watches the tabs registry. Rejected: a second reader of `tabs.json`, which that project says is read only through its own command.

What this change holds for adjutant-online: the meaning of the two lines in the style guide and the card, and the narrowing of the narration row that offers "an add-on being complete" for any finished step. What it holds for terran-command-center: one delegated task (task 9.5); its CLAUDE.md is not edited from here.

Rules settled here:
- Only comm tabs. An scv tab opened or closed says neither line.
- Only after success: `unplaced` still counts as opened (the tab exists; where it belongs is said on screen); a failed open or a close that did not print `closed` says nothing.
- Adoption of an existing session as a comm tab opens nothing, so it does not say "Add-on complete."; it plays the rescue sound (decision 17).
- "Abandoning auxiliary structure." already has one use, fixed by the owner on 2026-11-19 and specified in `task-narration`: an unused shell closed at his request. Both uses are "something auxiliary was closed on purpose", and the two cannot be confused in practice, so the line keeps both.
- Neither line has a prepared recording.

### 16. A nearly full disk also says "Additional supply depots required."

The owner's answer (2026-12-18): free disk space under 1 GB says this line. It is a machine condition, so the watcher of decision 8 measures it, with the same rules as the calm machine lines: no opening words, no source, waits for the voice to be free, once per episode, 30 minutes between repeats.

| Reading | Begins when | Must last | Has cleared when |
|---|---|---|---|
| space available to the user (`statfs`) on the filesystem of the home folder and on the root filesystem, if they differ | less than 1 GB on either | 30 s | 2 GB or more on both, for 2 minutes |

The line now has two meanings, a session's context half full and a disk nearly full; both are "no room left", and the context one comes with a source ("Message from shop api.") while the disk one comes alone. Rewording does not use the line: a notification that mentions a full disk still names the disk. Credits, quota and rate limits stay plain, with no game line (the owner's answer); memory is "Insufficient Vespene gas.".

### 17. Adopting a session as a comm tab plays a rescue sound of our own

The owner's answer (2026-12-18): adoption says no line; it plays the Terran rescue sound, `sc1-sounds/sound/misc/trescue.wav`, and if possible a sound of our own shaped after it, so that the game file is not needed at run time and only measured numbers come from it.

It is possible. The game file was measured on 2026-12-18: 1.9 s, a struck chime with no speech and no noise bed: a hard attack, steady partials near 590, 1,400 and 1,770 Hz (and a low one near 100 Hz), loudest in the first 0.2 s and dying away evenly, a tenth of its level after about 0.8 s. A sound of that kind is a sum of a few decaying sine tones, which is how the project already makes its own tones (`introTone`, `doubleBeep` and `comlink` in `src/effect/intro.ts`). So the rescue sound becomes one more generated tone there, built from numbers measured on the game file (the frequency of each partial, its level, its decay time, the attack), and the game file stays in `sc1-sounds/`, which git ignores. What cannot be promised is that it sounds identical: the result is a likeness, and the owner compares the two by ear (task 10.13).

The speaker gets a way to play it without words (`say.js --sound rescue`, reachable from `narrate.sh`), so it takes its turn with speech like any line. The trigger is in the command center's "Adoption" step, once for each session adopted as a comm tab (delegated, task 10.14). A session that does not hold the voice plays the sound without "Message from <sender>.": there are no words to attribute.

Alternative: play the game file. Rejected by the owner's own condition: it would be needed at run time, and it cannot be published with the repository.

## Risks / Trade-offs

- [The judge calls a turn "upgrade" that changed nothing] → The ordinary sentence follows the line and says what happened; the cost is one misleading word, not a lost message. Logged in the extension's output channel as `outcome: <class>` for review.
- [A second model call per announced turn] → Only for turns of at least `minimumSeconds`; one switch turns it off.
- [Trouble lines still too frequent in a long debugging session] → The not-twice-in-a-row guard; if that is not enough, a minimum time between trouble lines can be added later.
- [The session's real window cannot be found] → 400,000 tokens is assumed, the owner's usual window; a session with a smaller window then gets its warning late or never, which is the safe side for a warning.
- [The last 2,000 characters of the final message are sent to the model] → The same path and account as the rewording call, which already sends the first paragraph.
- [The lower heat line is heard at every long build: this processor is allowed to run near its limit] → No figure is fixed until a real build has been measured (task 8.2); the line is silent until then.
- [The machine shuts down faster than the ten seconds the critical line waits] → Accepted: without the wait a single bad reading would raise the worst alarm in the project.
- [The watching window is closed] → Another window takes the lock within a minute; the state file keeps the episodes.
- [A phoneme clause is tied to this voice model: another voice or engine may read the symbols differently, or not at all] → The table is applied only for the engine that accepts `[[…]]`; elsewhere the plain words are spoken. A new voice means listening to the four lines again.
- [Taking the respelling away from "Upgrade complete." brings back the silence it cured] → Task 7.3 listens for it; the phonemes give the "p" as a sound of its own, which the owner approved by ear.
- [The tab lines depend on a session following a written step, not on code] → The same holds for every other step of the tab rules; a missed line loses nothing but the sound.
- [The delegated step is never added in terran-command-center] → Task 9.5 is the hand-over, and the change is not archived before 9.6 hears both lines.
- [The generated rescue sound is not recognisable] → The owner compares it with the game's by ear; the partials and decay are plain numbers to adjust.

## Open Questions

The owner answered the earlier questions on 2026-12-18; the answers are in decisions 5, 7, 9, 15, 16 and 17; answer 7 (the other eight lines shaped to his recordings) was withdrawn the same day, see decision 14. What they leave open:

- (Implementation note: a pending condition resets its hold only when the reading reaches the clear side, not when it dips between the two figures, so a temperature hovering at the threshold still begins an episode.)
- Where Claude Code states a session's real context window. The transcript's model id does not carry it (checked 2026-12-18). Task 10.1 finds it; until it is found, every session is measured against 400,000 tokens.
- The begin figure for "Heat exceeding recommended level.", and whether a minute is the right time: set after task 8.2.
- Which disks count for the 1 GB rule. Proposed: the home folder's filesystem and the root filesystem; not removable or network drives.
- Does adopting a session as an scv tab make any sound? The answer covered comm tabs only. Proposed: none.
- When several sessions are adopted as comm tabs in one step, is the rescue sound played once for each or once in all? Proposed: once for each.
