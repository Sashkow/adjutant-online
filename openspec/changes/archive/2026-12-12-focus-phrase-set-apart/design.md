## Context

The speaker (`src/node/speak.ts`) splits a text into sentences (`splitParagraphs`), synthesises each sentence with the voice model, trims and tightens its pauses (`trimSilence`, `tightenPauses`), joins the sentences with gaps and applies the Adjutant effect. The voice model cannot be told how to intone or where to pause, and `tightenPauses` shortens every silence inside a sentence, so a pause written as punctuation is partly removed. The writer of the line (Claude, following the spell and clear-speech skills) knows which phrase is the communicative focus; the speaker does not and cannot guess it.

## Goals / Non-Goals

**Goals:**
- A listener hears where the communicative focus begins and ends.
- The writer marks it with something easy to type inside a shell argument.
- Unmarked sentences sound exactly as before.

**Non-Goals:**
- Finding the focus automatically from the text.
- Changing pitch or loudness of the focus (the model gives no control; the vocoder route of `shape-line.py` is for prepared lines only and too slow for live speech).
- More than one focus in a sentence.

## Decisions

**1. The writer marks the focus; the speaker never guesses.**
The communicative focus depends on what the listener already knows, which only the writer of the answer can judge. Alternative considered: a rule in the speaker (last noun phrase, word after "not"). Rejected: it would set the wrong words apart as often as the right ones, and a wrong focus is worse than none.

**2. Mark: double square brackets, `[[outside data]]`.**
It survives shell quoting, does not occur in ordinary prose, is not Markdown emphasis (asterisks are stripped by the reading rules of the spell skill), and is the same in Latin and Cyrillic text. Alternatives: asterisks (collide with Markdown), an option such as `--focus "outside data"` (breaks when the phrase occurs twice, and separates the mark from the text that respell stores).

**3. Delivery: the sentence is rendered in pieces and joined with short silences.**
The sentence is cut at the mark into up to three pieces (before, focus, after). Each piece is synthesised on its own and the pieces are joined with a silence of about 180 ms before the focus and about 140 ms after it (to be tuned by ear, task 3). The joined audio counts as one sentence for gaps, blips and interruption bounds.
Alternatives considered:
- Insert commas or dashes in the text sent to the model: the model's pause is uneven and `tightenPauses` caps it; it also changes the intonation of the whole sentence.
- Synthesise the whole sentence and cut silence in at the word boundaries: needs word timings, which the model does not return; finding them from the audio is unreliable for this voice.
Known cost of the chosen way: each piece gets its own sentence melody, so the first piece may end with a falling tone. Mitigation: pieces that are not last are synthesised with a trailing comma, which gives a continuing tone; the listening test in task 3 decides whether this is enough. If it is not, fall back for that sentence to plain delivery, never to a worse one.

**4. Limits that keep the focus meaningful.**
At most one focus per sentence and a focus of at most four words; a longer or second mark is ignored (the brackets are removed and the sentence is spoken plainly). The skills tell the writer to mark at most about one sentence in three.

**5. The stored reading keeps the mark.**
`last-reading.txt` stores the text with its brackets, so respell repeats the same delivery. Anything that shows the reading to a person strips the brackets.

**6. Scientific frames come from her sentence structures, not from her words (second part).**
The existing style reference (`skills/clear-speech/references/adjutant-style.md`) already groups her lines by what they do (reporting what she did, what she infers, alerts). The search goes through the same source lines again with a different question: which structures can carry a statement of a scientific text? The functions to cover: a finding ("X was found in Y"), an inference marked as one, a condition ("where A, B"), a comparison of two things, a limit or a missing result, a number with its unit, and a decision left to the listener. For each function at most two frames are kept, each recorded with the source line it is modelled on, so the choice can be checked. A frame is kept only if it adds no fact and no certainty that the sentence does not have: in scientific text a frame that makes an inference sound like a measurement is worse than no frame. Alternative considered: writing new frames in her general manner without a source. Rejected: the point of the request is that the structures are hers.
The two parts of this change share nothing in code and can be done in either order.

**7. When sessions talk to each other, the session in voice mode is the one voice (third part).**
What happened on 2026-11-24: the voice session sent a question to two sessions. Each sent its answer back and then ended its own turn with a closing message, which the notifier spoke; the voice session then spoke its summary. The same facts were heard twice, with nothing to tell the speakers apart. The existing requirement that "Receiving incoming transmission." is spoken when a peer message arrives was also not followed in that voice session, because the voice-mode skill does not mention it.

The owner's rule, in two cases:

- *Case 1, a session is in interactive voice mode.* That session speaks for all. When a message from another session reaches it, it says "Receiving incoming transmission.", then "From <session name>.", then reports the content in its own words (one to three sentences, as any voice answer). A turn in another session that was started by a message from a session, and not by the owner, is not announced by the notifier. No voice is changed: the name after "From" is enough to tell who is being reported.
- *Case 2, no session is in voice mode.* Each session reports for itself through its notification. The notification opens as today ("Message from <own project>."), then says "Receiving incoming transmission from <sender's name>.", then what the session did with it.

How the notifier knows which case holds: the voice listener already keeps its state under `~/.cache/adjutant-voice/voice/`; a marker there (session and time, renewed while the listener runs) means case 1. How it knows that a turn was started by a peer: the hook input of the turn names the origin of the message that started it; if that cannot be read reliably, the session itself sets the existing "quiet" marker of its folder when it answers a peer (the same marker `narrate.sh` uses to keep the notifier from speaking over a narration).

A question that only the owner can answer must never be lost by the silence of case 1: a session that ends a peer-started turn with such a question sends it on to the voice session as part of its reply, and the voice session speaks it with the alert opening.

Alternatives considered and not chosen:
- *A different voice or effect for other sessions, as the rule that tells speakers apart.* The owner said the sender's name is enough as the rule. Voice variants are tried separately as a trial (decision 8); if they pass, they add to the name and do not replace it.
- *One voice holds the floor for everything*: while a session is in voice mode, all notifications of other sessions are held back, not only the peer-started ones. Rejected for now: a session doing its own work for the owner should still be able to report a failure.
- *Skip sentences already spoken*: the notifier has a fingerprint of every spoken sentence and could skip repeats. Too weak: two sessions rarely use the same words for the same fact.
- *A tone or the line only, with no content*: loses the content in case 2, where nobody else will speak it.

**8. Voice variants are small offsets of the existing settings, chosen by ear (fourth part).**
The owner wants sessions to be told apart by sound, without losing the character. The speaker's settings (`src/effect/params.ts`) already cover what can change without touching the words: pitch (default 0.7 semitones), voice size (formant, default 0.4), the metallic doubling and the echo. A variant is a named set of offsets from the default preset, not a new voice model and not a new effect.

What is varied, and what is not:
- Varied: pitch, voice size, and the amount or delay of the doubling and the echo, each within a narrow band around the default.
- Not varied: speaking rate, pauses, the sentence opening lift and the wording. These carry her manner and the listener's comprehension, and the clarity work of earlier changes was tuned on them.

How the bands are found: a ladder of steps is rendered for each setting on the same three sentences (one alert, one report, one question). The owner marks, for each setting, the smallest step at which two renderings are heard as different speakers, and the largest step that is still heard as her. A setting whose first number is not below its second has no usable band and is dropped. Variants are then built from the usable settings, at most four besides the unchanged voice, because more would not be told apart from memory.

Which session gets which variant: the session in interactive voice mode always speaks with the unchanged voice. Other sessions get a variant by a stable rule from their project, so the same project always sounds the same; when there are more sessions than variants, variants repeat and the sender's name (decision 7) tells them apart.

The prepared lines (`src/node/lines/`, made by `scripts/shape-line.py`) are stored with the default voice. A session with a variant either speaks them in the default voice or has them shifted by the same offsets; the trial decides which sounds right.

Alternatives considered: a different stock voice per session (rejected: it is not her any more); a short identifying tone before each session's speech instead of a changed voice (kept as the fallback if no setting has a usable band).

**9. The 30-second limit on a phrase is raised and stops being an end of the request (fifth part).**
Found on 2026-11-24 from the listener's own log (`~/.cache/adjutant-voice/voice/debug.log`): `scripts/voice-listen.py` ends a phrase when `quiet_run >= end_silence or seconds >= 30`. The owner suspected the 2.5-second end silence; the log shows the other condition. Twelve phrases that evening were ended at exactly 30.0 s, all the requests that broke off among them; a request of 29.1 s passed whole.

No reason for the number is recorded in the code or in any design note. The likely origin is the recognition model's window of 30 seconds. The library (faster-whisper) is understood to accept longer sound and to work through it window by window; this is to be confirmed on this machine (task 8.1) before anything is changed.

The limit has two real uses, so it is raised and not removed:
- it stops a phrase from growing without end when computer sound or a broadcast never leaves a 2.5-second gap;
- it bounds the wait for recognition.

Decisions:
- The limit becomes a setting, `VOICE_MAX_PHRASE`, like `VOICE_END_SILENCE`, with a default of 120 seconds.
- A request that reaches the limit is cut there: what was said up to the limit is delivered as one request, and a line on screen tells the owner that it was cut at that length. Below the limit nothing but the end silence ends a request. Alternatives considered: keep collecting past the limit until the end silence comes (rejected: the limit would no longer bound anything, and its two uses above would be lost); deliver each stretch with a mark "continues" and let the agent wait for the rest (rejected: the agent would have to hold back its answer, and a missed mark would bring back today's fault).
- Sound that is gated as computer sound keeps today's behaviour and today's limit of 30 seconds, so a broadcast still cannot build an endless phrase. Which limit holds is decided by the present drop rule (`should_drop`): while the gated part of a growing phrase is large enough that the phrase would be dropped as computer sound (more than half a second and more than 15% of its length), the phrase ends at 30 seconds; otherwise it may run to `VOICE_MAX_PHRASE`.
- The end silence of 2.5 seconds stays as it is; the owner raised it from 1.2 on 2026-11-24 and the log gives no sign that it cuts requests.

**10. Recognition of a long request starts while the owner is still speaking (sixth part, separate).**
Today the whole phrase is queued for recognition only at its end. With decision 9 a request may last two minutes, and recognising it only then would mean a wait of tens of seconds. The listener therefore sends each finished stretch of a long phrase to recognition at once, cutting at a short dip in loudness near the 25-second mark so that no word is split, and joins the texts when the phrase ends. The last stretch is the only one left to recognise after the end silence.

What must stay true: the request is delivered once, as one text; the language is chosen once for the whole request (from its first stretch), so a request is not split between English and Ukrainian; a stop word is still acted on at once, also in the middle of a long request; and the fabricated-sentence filter is applied to each stretch.

Alternative considered: a streaming recogniser that revises its text as sound arrives. Rejected for now: it would replace the recognition model that the voice mode was tuned and licensed with, for a gain the stretch-wise way already gives.

Decision 10 does not depend on decision 9 being done first, but its benefit is small without it: under a 30-second limit there is only one stretch.

## Risks / Trade-offs

- [The pieces sound like separate sentences] → trailing-comma rendering; tune the silences; fall back to plain delivery if the test listener prefers it.
- [Short pieces (one word) are rendered badly by the model, as known for short Ukrainian words] → a minimum piece length; below it the focus is merged with the shorter neighbour or the sentence is spoken plainly.
- [The writer marks too much and the speech becomes choppy] → the limits of decision 4 and the rule in the skills.
- [Extra synthesis calls slow the first sound] → at most three pieces per marked sentence; unmarked sentences cost nothing.

- [A frame changes the certainty of a scientific statement] → the rule of decision 6; each frame is listed with the kind of statement it may carry (measured, inferred, not known).
- [Too few of her lines have a structure that fits] → report how many were found for each function; a function without a fitting line gets no frame and plain wording is used.

- [The voice-mode marker is left behind after a crash and other sessions stay silent] → the marker carries a time and is ignored when older than the listener's last heartbeat by a set margin.
- [A peer-started turn does real work the owner should hear about] → in case 1 the voice session reports it; the peer's reply must therefore say what was changed, not only that it answered.
- [Session names are long or unreadable aloud ("adjutant-online-96")] → spoken as project and number ("Adjutant online, ninety six"), by the same naming rule as the notification source.

- [No setting has a band that is both distinct and still her] → the trial reports this; the fallback is an identifying tone, or the name alone as in decision 7.
- [A variant lowers intelligibility, which earlier changes worked to raise] → every surviving variant is checked on the sentences of the clarity pass before it is kept.
- [The owner hears a variant as a different person and loses the single-character feel] → the "still her" judgement is made for each variant, and a variant can be struck out later with one setting.

- [A higher limit lets noise build long phrases that take long to recognise] → gated computer sound keeps the short limit; the drop rule for phrases that are mostly gated sound stays.
- [A cut between stretches splits a word or loses it] → cut only at a dip in loudness, with a short overlap; the interactive check reads back a long request word for word.
- [Two stretches are recognised in different languages] → the language of the first stretch holds for the request.
- [Recognition of stretches during speech loads the machine and delays the speaker's own voice] → one stretch at a time, at low priority; measured in the check.

## Open Questions

- The two silence lengths, and whether the pause after the focus is needed at all when the focus ends the sentence.
- Whether Ukrainian needs different lengths, since its stock voice paces differently.
- Which source of her lines is the reference for the search: the list already used for the style reference, or a fuller transcript of the campaign briefings.
- Whether the hook input reliably tells that a turn was started by another session; if not, the quiet-marker route of decision 7 is used.
- In case 1, whether notifications of other sessions for their own work (not peer-started) should be shortened to a headline. Left as today for now.
- Whether the variant belongs to the project (stable across days) or to the session (two sessions of one project differ). The design assumes the project.
- Whether the Ukrainian voice gets the same offsets or its own ladder.
- The default of `VOICE_MAX_PHRASE`: 120 seconds is a first guess; the interactive check with the owner sets it.
- Whether a request cut at the new limit should also be answered with a spoken line, or the line on screen is enough. On screen only for now.

## Listening test, 2026-11-25: parts 1-4 deferred

Pauses of 180/140 and 300/220 ms, a slower focus, a louder focus and slower plus louder with short pauses were all tried by ear; the owner judged none of them to work as a focus cue. Parts 1 to 4 of this change (the focus mark, its delivery and the skill rules; tasks 1 to 4) are set aside and moved to the change `focus-phrase-delivery`, which keeps the attempt as a patch. The other parts of this change (scientific frames, speech between sessions, voice variants, long phrases) do not depend on them.

## Voice variant ladder, 2026-11-25 (task 7.1-7.2)

Method changed at the owner's request: each step was played alone on the report sentence and judged "take" or "not" (instead of the two band marks). Results:

| Setting (default) | Taken | Not taken |
|---|---|---|
| Pitch (0.7 st) | +1 | -2.5, -1 (no audible difference), +2.5 |
| Voice size (0.4 st) | -0.7, +0.7, +1.5 (rarely) | -1.5 |
| Doubling delay (12 ms) | 6, 9, 18, 24 | none |
| Echo delay (70 ms) | 100, as an emphasis example only | 30, 50 (no audible difference), 140 |

Earlier, when asked only about "different speaker", the owner marked pitch +1 and +2.5 as different. Echo 100 ms is kept for the deferred change `focus-phrase-delivery`, not as a speaker variant.

## Voice variants judged, 2026-11-25 (task 7.3)

Each rendered on an alert, a report and a question and judged by the owner: A (pitch +1 st) taken; B (voice size -0.7 st, doubling 18 ms) taken; C (voice size +0.7 st, doubling 6 ms) taken; D (doubling 24 ms alone) taken. The owner did not separately score "different speaker" or "clarity" for the variants; both still to be checked in the week of use (task 7.8). Task 7.4 does not apply: variants passed.

## Prepared lines, 2026-11-25 (task 7.7)

Decided by ear: prepared lines are shifted with the session's variant (the effect chain runs on them as on any speech). No change to the speaker was needed. Task 7.8 (a week of use) remains.

## Scientific frames: the search, 2026-11-25 (tasks 5.1-5.3)

Source (5.1): the owner chose the fuller scripts. Checked: the Adjutant's lines in `admiral-po-sc1-script.txt` and `admiral-po-bw-script.txt` are the ones already extracted in `adjutant-lines-admiral-po.md`, and the wiki's `sc1-bw-campaign-script.wiki.txt` has the same lines as `adjutant-lines.txt`, so the search used those, with the alerts file. The StarCraft II lines were not used (a different character).

Frames kept (5.2-5.3), at most two per function, with the kind of statement each may carry:

| Function | Frame | Source line | May carry |
|---|---|---|---|
| Finding | "Our sensors have detected [X] in [place]." | "our sensors have detected a fully functional Psi Disrupter on the planet's surface" (XT-07) | measured |
| Finding | "[X] detected in [place]." | "Vice Admiral Stukov detected in Sector 8." | measured |
| Inference | "It appears that [claim]." | "It appears that General Duke has successfully activated…" (T-10) | inferred |
| Inference | "It would appear that [claim]." | "It would appear that the Vice Admiral did not destroy the Psi Disrupter" (XT-07) | inferred |
| Condition | "In order to [goal], you will need to [step]." | "In order to prevent meltdown, you will need to reach the manual override terminal" (XT-07) | required step |
| Condition | "[X] must be [done] if [Y] is to happen." | "The Cannon must be shut down if any escape attempt is to be made." (T-10) | required step |
| Contrast | "[A]. However, there is still [B]." | "However, there is still a considerable number of defenders" (XT-08) | measured or inferred, as the parts are |
| Limit / not known | "[X] is still unknown." | "Each cerebrate's distinct capabilities are still unknown, so proceed with extreme caution." (XT-08) | not known |
| Limit / not found | "We have been unable to locate [X]." | "We've been unable to locate any source of military relief" (T-03) | not known |
| Number | "[Number] [things] have [verb]." | "Three stations have fallen to the Zerg already." (T-03) | measured |
| Number | "[Number] [unit] until [event]." | "Ten minutes until dropship arrival." (T-03) | measured |
| Decision left to the listener | "[X] is prepared and may be initiated at your convenience." | T-00 and XT lines | no claim |
| Decision left to the listener | "Whenever you feel you are ready, you may [X]." | T-00 idle line | no claim |

No fitting line for: a comparison of two quantities ("A is larger than B"), a ratio or a percentage, and an error range. These are spoken in plain wording.

Listening test (5.4), 2026-11-25, ten invented imputation sentences: the owner struck "Our sensors have detected…" (sentence 1) unless real sensors are involved; this reverses the 2026-11-13 allowance of it as a figure of speech for a finding. The finding function keeps "[X] detected in [place]." Sentence 10 was asked to be repeated; other verdicts pending.

Verdict on the rest (2026-11-25): sentences 2 to 10 accepted. New rule: "I", not "we", unless several people, or people and agents, are involved. The frames are in `skills/clear-speech/references/adjutant-style.md`, and in short form in `skills/spell/clear-speech-card.md` (step 4b). `scripts/install-skills.sh` not yet run for them.

## Variants only between sessions, 2026-11-25

Owner: use variants only when several sessions are talking to each other. The notifier therefore passes a variant only for a notification marked `peer` (a turn started by another session). Nothing marks it yet: part 6 (task 6.1, whether the hook input names the origin of a turn) supplies that. Until then no variant is used; the speaker option and the project-name rule stay in place. Tasks 7.6 and 7.8 are revised accordingly: 7.8's week of use needs part 6 first.

## Long phrases, recognition check, 2026-11-25 (task 8.1)

faster-whisper (small, int8, this machine) took synthetic English speech in one call: 57 s of audio in 13.6 s (152 words, ended on the last sentence) and 94 s in 19.4 s (252 words, ended on the last sentence). No window limit showed. 120 s was not run; by the same ratio (about 0.2 of the length) it needs about 25 s. Tested with the Adjutant's own synthesised voice, not the owner's microphone; the interactive check (8.5) still needs the owner.

## Speech between sessions, what the notifier can know, 2026-11-25 (tasks 6.1-6.5)

6.1: yes. The transcript's user entry that opens a turn carries `turnOrigin` ("human", "peer", "task_notification", "scheduled", ...) and `origin`: `{kind: "peer", name, ...}` for a session (with `handback: true` when it is the session's own subagent reporting back) or `{kind: "channel", server}` for a channel. Found in 13 000 entries of the owner's transcripts; real peer entries seen were subagent hand-backs and one channel ("ari-campus"), so the exact shape of a message from another interactive session has not been seen with the sender's session name. Implemented in `vscode-extension/hook.js` (`peerOfTurn`), reading the name from `origin.name` or `origin.server`. Needs the three-session test (6.8) to confirm. The quiet-marker route was not needed.

6.2: the voice-mode marker is the listener's own pid file, `~/.cache/adjutant-voice/voice/listener.pid`; the notifier counts voice mode as on only if that process is alive (`voiceModeActive`), so a leftover file is ignored. No second marker was added.

6.3-6.5: in `extension.js`, a peer-started turn is not spoken while voice mode is on; otherwise it is spoken as "Message from <own project>. Receiving incoming transmission from <sender>. <report>", exempt from `minimumSeconds`. `spokenSender` in `messages.js` says "adjutant-online-96" as "Adjutant online, ninety six". Only a notification for a peer-started turn gets a voice variant.

## Stretch-wise recognition, 2026-11-25 (tasks 9.1-9.4)

Implemented in `scripts/voice-listen.py`: a phrase longer than 25 s is cut at a dip of 0.3 s or more (`should_cut`), each stretch is queued for recognition at once with 0.5 s of overlap, the language comes from the first stretch, and `join_stretches` removes words the overlap said twice. A stop word or "Adjutant offline" in a stretch is acted on at once; the fabricated-sentence filter and the drop rule work for each stretch; a restart of a mostly-computer-sound phrase sends a marker so earlier stretches belong to no request.

Check with synthetic speech (94 s, five paragraphs, cuts at paragraph ends, not at real dips): one call took 19.3 s and gave 252 words; three stretches gave 251 words, word match 0.970. The differences were recognition variance ("sequins each" or "sequenced each of", "variance" or "variants") and one real loss at a cut ("the fifth" became "if"), because the emulated cut fell inside a word. With the first stretches recognised during speech, the wait after the last word fell from 19.3 s to 4.3 s. Real dips and the owner's voice still need the interactive checks (8.5, 9.5, 9.6).

## Long requests with the owner, 2026-12-12 (task 8.5)

Spoken by the owner into the microphone, the log read after each:

| Request | Result |
|---|---|
| About 79 s of continuous speech | One request: three stretches of 25 s and a final 2.7 s, joined with no word lost or doubled; delivered 5.6 s after the last word |
| A pause of about two seconds in the middle (end silence 2.5 s) | Split in two: a counted "two seconds" ran past 2.5 s |
| A pause of about four seconds | Split in two, as intended |
| A pause of about two seconds, after the change below | One request (17.9 s of sound), delivered 7.0 s after the last word |

Chosen by the owner: `VOICE_END_SILENCE` 3.5 s (was 2.5), so a short thinking pause stays inside a request, at the cost of one second more before each answer. `VOICE_MAX_PHRASE` stays at 240 s.

## Wait after the last word, with the owner, 2026-12-12 (task 9.5)

End silence 3.5 s throughout. "Before" is the one-call measurement of 2026-11-25 (recognition after the phrase ended: 13.6 s for 57 s of speech, 19.4 s for 94 s), plus the end silence.

| Request | Before (one call) | After (stretches) |
|---|---|---|
| About 32 s | about 8 s of recognition | 5.2 s after the last word (1.7 s recognition) |
| About 57 s | 13.6 s + end silence | 5.2 s after the last word (1.7 s recognition) |
| About 79 s (from the 8.5 check, end silence 2.5 s) | about 17 s + end silence | 5.6 s after the last word |
| About 100 s | 19.4 s + end silence | skipped by the owner's decision: the shorter ones were judged sufficient |

The wait no longer grows with the length of a request: only the last stretch is recognised after the owner stops.

## The speaker's own voice during recognition, 2026-12-12 (task 9.6)

- By ear: the owner talked while the Adjutant spoke a passage of seven lines and heard her voice as normal, with no breaks and no slowing. In that run the listener dropped the mixed stretch as computer sound before recognising it, so the overlap the owner heard was with the recognition of his clean speech just before it.
- Measured, without sound (`say.js --no-play`), three lines of ordinary length each: rendering took 2.9–4.1 s on an idle machine and 4.5–5.4 s while faster-whisper (small, int8, 8 threads, the listener's settings) recognised 25-second stretches back to back. That is about one second more per line in the worst case. The listener recognises one stretch of about 4 s every 25 s, so a line overlaps it at most partly. A line is rendered whole before it plays, so the slowdown delays a line but cannot break it.
- Recognition does not run at low priority: the listener sets no `nice` and uses `cpu_threads=8`; the risk note above assumed otherwise. Not changed, because the measured delay is small.

## One voice between sessions, with the owner, 2026-12-12 (task 6.8, not passed)

Three rounds; this session asked adjutant-online-38 and ari-gym-15 for a one-line report each time.

- Round 1, voice mode on: passed. The owner heard each report once, from the asking session, with the sender named, and nothing from the two answering sessions.
- Round 2, voice mode off: the owner answered "yes", but by the code below nothing should have been spoken; the answer is not trusted.
- Round 3, the listener killed with `kill -9` and its pid file left: the owner heard nothing (repeated once with one session, still nothing).

Cause: since peer-talk-silence, `announcesTurn(peer)` in `vscode-extension/hook.js` returns false for every turn whose `turnOrigin` is `peer`. A reply to this session's own question also arrives as such a turn, so outside voice mode the asking session's notifier is silent, the answering sessions are silent by rule, and `skills/spell/core.md` tells the asker not to add the line itself ("the notification of this session reports the reply"). The reply is spoken by no one. Tasks 6.3 and 6.4 (the notifier speaking for a peer turn outside voice mode) were superseded by that rule. Open: either the asking session speaks the report itself outside voice mode too, or the notifier tells a reply from a request.

Decided by the owner the same day: the asking session speaks the report itself, also without voice mode (`skills/spell/core.md`, "A message from another session"); the notifier is not changed. 6.8 stays open until rounds 2 and 3 are run again with this rule.

Rerun the same day under the new rule, the listener killed with its pid file left, voice mode off: this session spoke adjutant-online-38's reply itself and the owner heard it. He heard a long pause and the notification opening between "Receiving incoming transmission." and the report, because they were two calls (the second prepared only after the first, and opening with the default lead). The rule now puts the line, the sender and the report in one call with one double beep; the owner heard a sample and judged it right. Task 6.8 passed.

## Archive, 2026-12-12

Archived at the owner's word with 14 tasks open: groups 1-4 (the focus mark) were set aside to `focus-phrase-delivery`, and 7.8 (the week-long trial of the voice variants) is left to the owner. Two deltas were not kept in the main specs: `focus-phrase` (not built) and the task-narration change "A message from another session is announced with her line", which predates peer-talk-silence and would have undone it. The cross-session-speech requirements for speech without voice mode and for a stale marker were replaced by a change to peer-talk "The asker reports the exchange once" (task 6.8).
