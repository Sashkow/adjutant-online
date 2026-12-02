## 1. Parsing the mark

- [ ] 1.1 In `src/tts/text.ts`, add a function that takes a sentence and returns its pieces (before, focus, after) or the plain sentence when there is no valid mark; brackets are always removed from what is spoken
- [ ] 1.2 Apply the limits: one mark per sentence, at most four words, minimum piece length; otherwise plain delivery
- [ ] 1.3 Tests in `src/tts/text.test.ts`: middle, start, end, two marks, long mark, Cyrillic text, a mark that spans a sentence boundary

## 2. Delivery

- [ ] 2.1 In `src/node/speak.ts`, render a sentence with a focus piece by piece (pieces that are not last with a trailing comma) and join them with the two silences; the result is one chunk
- [ ] 2.2 Make sure `tightenPauses` runs on each piece before joining, so the added silences are not shortened
- [ ] 2.3 Check that sentence bounds, the lead-in blip and prepared lines behave as before (`src/node/interrupt.test.ts`, `turn.test.ts`)

## 3. Tuning by ear

- [ ] 3.1 Render the example "The [[outside data]] do not prefer either one." and four more English and three Ukrainian sentences, each plain and with the focus
- [ ] 3.2 The user listens and chooses the two silence lengths, and says whether the trailing-comma tone is acceptable; record the chosen values and the date in `design.md`
- [ ] 3.3 If the pieces sound like separate sentences in spite of tuning, stop and report before changing the approach

## 4. Skills

- [ ] 4.1 `skills/spell/clear-speech-card.md` and `skills/clear-speech`: the rule for marking a communicative focus, with the example and the one-in-three limit
- [ ] 4.2 `skills/spell/core.md`, `narrate.md`, `ukrainian.md` and `skills/adjutant-online`: mention the mark where lines are composed; milestone lines normally carry none
- [ ] 4.3 `skills/respell` and `read-aloud.sh`: the stored reading keeps the brackets; anything printed for a person strips them
- [ ] 4.4 Run `scripts/install-skills.sh` so the installed skills match

## 5. Sentence frames for scientific text (independent of groups 1-4)

- [x] 5.1 Agree with the user which collection of the Adjutant's original lines is the source
- [x] 5.2 Go through the lines and note every sentence structure that could carry a statement of a scientific text, grouped by function: finding, inference, condition, comparison, limit or missing result, number with unit, decision left to the listener
- [x] 5.3 For each function keep at most two frames; record each with its source line and with the kind of statement it may carry (measured, inferred, not known); report the functions for which nothing fits
- [x] 5.4 Try the frames on ten sentences from a real spoken review of an article (the placenta imputation article of 2026-11-24 is the test case); the user listens and strikes out frames that sound wrong or change the meaning
- [x] 5.5 Add the frames that remain to `skills/clear-speech/references/adjutant-style.md` and, in short form, to `skills/spell/clear-speech-card.md`; Ukrainian speech keeps its own manner and gets no translated frames

## 6. One voice when sessions talk to each other (independent of groups 1-5)

- [x] 6.1 Find out what the notifier can know: does the hook input of a turn say that it was started by a message from another session, and does it give the sender's name? Record the answer in `design.md`
- [x] 6.2 Voice-mode marker: the listener writes and renews a marker under `~/.cache/adjutant-voice/voice/` while it runs, and removes it on switch-off; a marker without a running listener counts as absent
- [x] 6.3 Notifier, case 1: when the marker is present, do not speak the closing message of a turn started by another session
- [x] 6.4 Notifier, case 2: when no marker is present, open such a turn's notification with "Message from <own project>. Receiving incoming transmission from <sender's name>."
- [x] 6.5 Sender names for speech ("adjutant-online-96" as "Adjutant online, ninety six"), by the naming rule of the notification source
- [x] 6.6 `skills/adjutant-online`: on a message from another session, say "Receiving incoming transmission.", "From <sender>.", then the report; a question for the owner in it is spoken with the alert opening
- [x] 6.7 `skills/spell/narrate.md` and `core.md`: the sender's name after the line; a session that answers a peer puts any question for the owner into its reply
- [ ] 6.8 Test with three sessions: one in voice mode asks two for a report (each fact heard once, with the sender named); then the same without voice mode (each session names itself and the sender); then with the listener killed (no session stays silent)

## 7. Voice variants for sessions (a trial; after group 6)

- [x] 7.1 Render a ladder of steps for pitch, voice size, doubling and echo on three sentences (an alert, a report, a question), each setting on its own, written to a folder outside the repository
- [x] 7.2 The owner listens and marks, for each setting, the smallest step heard as a different speaker and the largest step still heard as the Adjutant; record both in `design.md` with the date
- [x] 7.3 Build up to four variants from the settings that have a usable band; the owner judges each for "different speaker", "still her" and clarity; strike out what fails
- [x] 7.4 If nothing passes, record that, try the identifying tone, and stop here
- [x] 7.5 Named variants in `src/effect/params.ts` as offsets from the default preset; an option of the speaker to choose one
- [x] 7.6 The notifier assigns a variant by project; the session in voice mode keeps the default voice
- [x] 7.7 Decide by ear whether prepared lines are spoken in the default voice or shifted with the variant
- [ ] 7.8 The owner uses the variants for a week with several sessions and says whether to keep them

## 8. A long spoken request is kept whole (independent of the other groups)

- [x] 8.1 Confirm on this machine that the recognition library handles a phrase of 60 and of 120 seconds in one call, and note the recognition time for each
- [x] 8.2 `scripts/voice-listen.py`: replace the fixed 30 by the setting `VOICE_MAX_PHRASE` (default 120 s); a phrase that the drop rule (`should_drop`) would drop as computer sound keeps the limit of 30 s
- [x] 8.3 A request that reaches `VOICE_MAX_PHRASE` is delivered as far as it went and reported on screen as cut at that length; below the limit only the end silence ends a request
- [x] 8.4 Tests in `scripts/voice_listen_test.py`: fifty seconds of speech is one phrase; a two-second pause does not split; a three-second pause splits; gated sound still ends at the short limit
- [ ] 8.5 Interactive check with the owner, the log read after each: a sentence longer than 30 seconds without pauses; one with a pause of about two seconds; one with a pause over three seconds; record the three results and the chosen default in `design.md`
- [x] 8.6 `skills/adjutant-online` and the listener's header comment: the new setting

## 9. Recognition starts while the owner speaks (separate; best after group 8)

- [x] 9.1 Cut a growing phrase into stretches at a dip in loudness near 25 seconds, with a short overlap, and queue each finished stretch for recognition at once
- [x] 9.2 Join the stretch texts in order when the phrase ends; remove words doubled by the overlap; one delivery, one language (taken from the first stretch)
- [x] 9.3 Keep the stop word, the fabricated-sentence filter and the drop rule working for each stretch
- [x] 9.4 Tests: a recorded request of ninety seconds gives the same text stretch-wise as in one call; no word lost or doubled at the joins
- [ ] 9.5 Measure with the owner: the wait from the last word to the delivery, for requests of 20, 60 and 100 seconds, before and after
- [ ] 9.6 Check that recognising during speech does not delay or distort the speaker's own voice

## 10. Records

- [x] 10.1 README: one paragraph on the communicative focus and its mark, one line on the scientific frames, the two cases of speech between sessions, the voice variants if they are kept, and the settings for long requests
- [x] 10.2 Build `dist-cli` and run the test suite
