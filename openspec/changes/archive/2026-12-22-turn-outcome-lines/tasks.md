## 1. Judging a turn

- [x] 1.1 Add `vscode-extension/outcome.js` with the fixed judging prompt and `judge(message, { claudePath, model })`, which runs `claude -p` in the rewording work folder and resolves to `research`, `upgrade`, `forces`, `base` or `''`
- [x] 1.2 Accept a reply only when it is exactly one class word; anything else, a failure or a timeout gives `''`
- [x] 1.3 Add the evidence guard: `forces` and `base` become `''` when the message states no failure
- [x] 1.4 Add `lineFor(outcome)` returning the four spoken lines
- [x] 1.5 Tests for 1.2 to 1.4 with a stubbed call, including the examples in the spec

## 2. Speaking the line

- [x] 2.1 In `handleEvent`, start the judging call beside the rewording call for an announced turn, and carry the outcome on the queue item
- [x] 2.2 In `announce` (`messages.js`), place the outcome line after the opening words and before the sentence; a trouble line makes the item an alert
- [x] 2.3 Drop a calm line when the turn ends with a question; drop every line when the message is Ukrainian
- [x] 2.4 Remember the last trouble line per session id in a file beside the event spool; skip the same line on the next announced turn; clear on any other outcome
- [x] 2.5 Add the setting `adjutantVoice.outcomeLines` (default on) and log `outcome: <class>` in the output channel
- [x] 2.6 Tests for the wording of 2.2 to 2.4 in `messages.test.js`

## 3. The context warning

- [x] 3.1 Add `contextTokens(transcriptPath)` to `hook.js`: the sum of the three input figures of the last usage record, or undefined
- [x] 3.2 Check during implementation whether the transcript tells the window size; otherwise use `adjutantVoice.contextWindowTokens` (default 200000) and take 1,000,000 for a session whose usage is already above it
- [x] 3.3 Speak "Additional supply depots required." once per session at 50 %: appended to the turn's notification when the turn is announced, a notification of its own when the turn is too short, held for the next turn when the turn is quiet for another reason
- [x] 3.4 Keep a marker per session id; delete markers older than a week
- [x] 3.5 The Ukrainian sentence for a Ukrainian session: "Контекст сесії заповнено наполовину."
- [x] 3.6 Tests for 3.1, 3.3 and 3.4 with sample transcripts

## 4. The style guide

- [x] 4.1 Add one table of the ten lines (five turn outcomes, five machine warnings), their meanings and where each is spoken to `skills/clear-speech/references/adjutant-style.md`, with the note that the nuclear lines and "Unacceptable landing zone." are not outcome lines, and that the meanings of minerals, Vespene gas and energy are the owner's, not the game's
- [x] 4.2 Add the same ten lines, shortly, to `skills/spell/clear-speech-card.md`, replacing its stand-ins for a shortage
- [x] 4.3 In `skills/clear-speech/SKILL.md`, replace the three stand-ins for a shortage with the owner's meanings and change the worked example "We are out of API credits." to "Insufficient credits."; update the note on the mapping in the style guide's pattern review
- [x] 4.4 Narrow the "A step finished well" and "Something is missing" rows of `skills/spell/narrate.md` so the listed lines keep their one meaning
- [x] 4.5 Run `scripts/install-skills.sh` and rebuild the extension's copy of the skill (`vscode-extension/clear-speech.md`)
- [x] 4.6 Check with the rewording call that sentences about credits, a rate limit and a full disk no longer come back as game lines

## 5. Watching the machine

- [x] 5.1 Add `vscode-extension/machine.js` with one reader per condition, each returning a number or undefined when the system does not offer it: processor pressure (`/proc/pressure/cpu`, falling back to the load average), available memory (`/proc/meminfo`), battery level and status (`/sys/class/power_supply/BAT*`), package temperature and its maximum (`coretemp` under `/sys/class/hwmon`), and every thermal zone with a sane `critical` trip point
- [x] 5.2 Add the episode logic as a pure function of readings and time: begin figure, how long it must last, clear figure held for two minutes, the minimum time between repeats, and the lower heat line silent during critical heat
- [x] 5.3 Keep the episodes in a state file beside the event spool, and a lock file so that one window watches; the others take over within a minute when the holder is gone
- [x] 5.4 Add the settings: `adjutantVoice.machineWarnings` (default on) and the begin and clear figures under `adjutantVoice.machine.*`
- [x] 5.5 Tests for 5.1 with sample files (including a missing battery and a zone with a nonsense trip point) and for 5.2 with a clock that is stepped by hand, covering every scenario of the machine-warnings spec

## 6. Speaking a machine warning

- [x] 6.1 Start the watcher when the extension activates and stop it on deactivation; poll every ten seconds
- [x] 6.2 Put a warning on the queue as a fixed line: not reworded, no source, default voice; the three calm lines with no opening words
- [x] 6.3 The battery and critical heat as priority alerts opening "Priority alert!"; critical heat to the front of the queue
- [x] 6.4 Extend `announce` in `messages.js` and its tests for a notification without a source
- [x] 6.5 Log each reading that begins or ends an episode in the output channel

## 7. Approved pronunciations (replaces the owner's delivery, dropped 2026-12-18)

- [x] 7.1 Add a table of line pronunciations to `src/tts/text.ts`, applied to a sentence that is exactly one of the lines, before `RESPELLINGS`: "Research complete." → `[[ɹˈiːsɜːtʃ kəmplˈiːt]]`, "Upgrade complete." → `[[ˈʌp ɡɹeɪd kəmplˈiːt]]`, "Not enough energy." → `[[nɑːt ɪnˈʌf ɛnˈɜːdʒi]]`, "Not enough minerals." → `[[nɑːt ɪnˈʌf mɪnˈɜːlz]]`
- [x] 7.2 Tests: the line alone, the line after "Priority alert!" and after "Message from shop api.", any capitals; the words inside a longer sentence unchanged ("upgrade" there still respelled)
- [x] 7.3 Listen to "Upgrade complete." for the silence that the respelling of 2026-11-30 cured; raise `VOICE_VERSION` (measured 2026-12-18, not heard: 80 to 125 ms at the "p g" in three renderings, against 185 ms before the respelling; `VOICE_VERSION` is 26)
- [x] 7.4 Change the critical heat line to "Heat level critical: shutdown imminent." everywhere it is written: `vscode-extension/machine.js` and its tests, the fixed-lines table in the style guide, the spell card; run `scripts/install-skills.sh` and rebuild the extension's copy (done; installed as extension 0.1.23 on 2026-12-19)
- [x] 7.5 Take back the owner's-delivery work: delete `src/node/lines/not-enough-minerals.wav` and `not-enough-energy.wav`, their entries in `PREPARED_LINES` (`src/node/speak.ts`) and in `LINES` and the header of `scripts/shape-line.py`, and any test of them; `reference/owner-deliveries/` stays as it is
- [x] 7.6 Check through `dist-cli/say.js` that each of the four lines is rendered fresh with the approved pronunciation, alone and inside a notification
- [x] 7.7 Record the four pronunciations and the colon in the style guide's notes on the fixed lines, with the date and what was rejected

## 8. Checks with the owner

- [x] 8.1 Listen with the owner to the lines that were not reviewed by ear on 2026-12-18 (the two trouble lines, supply depots, Vespene gas, the two heat lines, the two tab lines) and fix any pronunciation the same way (the owner listened to them, 2026-12-18; no fix asked for)
- [ ] 8.2 Log the package temperature and the processor pressure during a real heavy build and a normal working day, and fix the defaults for the two calm thresholds from that
- [ ] 8.3 Run a day of ordinary work with the output channel open and review the logged outcomes: how often each line was spoken, and whether a trouble line or a machine warning was ever wrong
- [ ] 8.4 Try each machine line with its figure set low enough to trigger (never by heating or draining the machine), including during a reading
- [ ] 8.5 Settle the open questions in design.md

## 9. The tab lines

- [x] 9.1 Add the two tab lines to the table of fixed lines in `skills/clear-speech/references/adjutant-style.md` (now twelve lines): "Add-on complete." for a comm tab opened, "Abandoning auxiliary structure." for a comm tab closed and, as before, an unused shell closed at the owner's request; add both, shortly, to `skills/spell/clear-speech-card.md`
- [x] 9.2 In the fanservice table of `skills/spell/narrate.md`, take "an add-on being complete" out of the "A step finished well" row, so the line is not picked for any finished step
- [x] 9.3 Run `scripts/install-skills.sh` and rebuild the extension's copy of the skill
- [x] 9.4 Check that `narrate.sh --keep "Add-on complete."` and `narrate.sh --keep "Abandoning auxiliary structure."` are spoken alone, with no opening words, from a session in another repository
- [ ] 9.5 Delegate to terran-command-center (a session of that repository, with the owner's confirmation there): add the two spoken steps to its CLAUDE.md, "Tabs": "Add-on complete." in "Creating a comm tab" after the tab is opened and registered; "Abandoning auxiliary structure." wherever a comm tab is closed, after `close-session` prints `closed`; neither for an scv tab, neither on failure
- [ ] 9.6 With the owner: open a comm tab and close it, and hear each line once; open and close an scv tab and hear neither
- [ ] 9.7 Pass the owner's answers about the tab lines (2026-12-18, design decision 15) to terran-command-center with task 9.5: any session says the line; without the voice, "Message from <sender>." first in one piece; the tab's name on screen only

## 10. The owner's answers of 2026-12-18

- [ ] 10.1 Find where Claude Code states a session's real context window (what it passes to hooks and the status line, its session files, a table of known model ids) and read it for each session in `outcome.js`
- [ ] 10.2 Change the default of `adjutantVoice.contextWindowTokens` to 400000, used only when the window cannot be found; update `windowFor`, `halfFull` and their tests, including two sessions with different windows
- [ ] 10.3 Remove the built-in figure for "Heat exceeding recommended level.": no default for `adjutantVoice.machine.heatBegin`, the line silent while it is unset, a figure at or above the critical threshold refused; tests for the three scenarios
- [ ] 10.4 After task 8.2, set the lower heat figure and its time with the owner
- [ ] 10.5 Add free disk space to `machine.js`: `statfs` on the home folder's filesystem and the root filesystem, under 1 GB for 30 s begins, 2 GB on both for 2 minutes clears; it speaks "Additional supply depots required." as a calm machine line; tests with a stubbed reading
- [ ] 10.6 Update the fixed-lines table in the style guide and the card: supply depots with its two meanings (context half full, disk under 1 GB); credits, quota and rate limits plain; run `scripts/install-skills.sh` and rebuild the extension's copy
- [ ] 10.10 Measure `sc1-sounds/sound/misc/trescue.wav`: each partial's frequency, level and decay time, the attack, the length
- [ ] 10.11 Add a generated rescue tone to `src/effect/intro.ts` from those numbers, with a test of its length and level
- [ ] 10.12 Add a way to play a sound without words to the speaker (`say.js --sound rescue`, and through `narrate.sh`), taking its turn with speech
- [ ] 10.13 Play the generated sound to the owner beside the game's; adjust until he accepts it
- [ ] 10.14 Delegate to terran-command-center: in "Adoption", play the rescue sound once for each session adopted as a comm tab, and say no line
- [ ] 10.15 Check that a session without the voice speaks "Message from <sender>. Add-on complete." as one piece with the double beep
- [ ] 10.16 Settle what the answers left open (design.md, Open Questions): which disks count, sound for an adopted scv tab, one sound or several when several sessions are adopted

