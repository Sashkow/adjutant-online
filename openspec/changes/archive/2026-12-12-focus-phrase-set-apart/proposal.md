## Why

In a spoken answer the word or phrase that carries the meaning of the sentence, its communicative focus, is spoken at the same pace and with the same joins as the words around it, and the listener can lose it. The case that prompted this (2026-11-24): in "The outside data do not prefer either one" the listener could not tell where "outside data" began and ended, and asked for the sentence to be repeated and explained. The voice already runs words together more than a human reader, and the metallic effect adds to it, so the focus needs help that plain text cannot give.

## What Changes

- The writer of a spoken line can mark one **communicative focus** in a sentence: the word or short phrase the sentence exists to deliver (a contrast, a negation, a new term, the answer itself).
- The speaker says a marked focus **apart from the other words**: a short pause before it and after it, with the phrase itself unbroken. In the example: "The … outside data … do not prefer either one."
- A sentence without a mark is spoken exactly as today.
- The speech skills (spell, clear-speech, voice mode) say when to mark a focus and when not to, so that it stays rare enough to mean something.
- The mark is never spoken aloud and never shown as punctuation in the stored reading that "respell" repeats; the repeat keeps the same focus.
- Works for English and Ukrainian sentences.

- **Second part, independent of the first: sentence frames for scientific text.** The Adjutant's lines in the original game are searched for sentence structures that suit a scientific report (stating a finding, an inference, a condition, a comparison, a limit, a missing result, a request for a decision). The structures that fit are added to the speech rules as frames, each with its source line, so that a read-aloud article review or analysis report sounds like her and stays exact.

- **Third part, independent of the others: one voice when sessions talk to each other.** On 2026-11-24 a session in voice mode asked two other sessions for reports. Each answered it, each also spoke its own closing notification, and the voice session then summarised the same facts aloud: the owner heard everything twice and could not tell who was speaking. The rule the owner asked for has two cases.
  - **A session is in interactive voice mode:** it does all the talking. For every message it receives from another session it says "Receiving incoming transmission.", then "From" and the name of that session, then its report. The other sessions speak no notification for turns that answer it.
  - **No session is in voice mode:** each session reports for itself. Its notification opens as usual with "Message from" and its own project, and then says "Receiving incoming transmission from" and the name of the session whose message it received, so the owner knows who is talking and from whom the message came.

- **Fourth part, a trial that follows the third: voice variants for different sessions.** Several versions of the voice are tried, distinct enough that the owner hears that different sessions are speaking, and close enough that each is still heard as the Terran Adjutant. The variants are made from the speaker's existing settings (pitch, voice size, the metallic doubling and echo); the owner judges them by ear, and only variants that pass both tests are kept. Until then nothing about the voice changes.

- **Fifth part: a long spoken request is kept whole.** The listener ends a phrase after 2.5 seconds of silence or when the phrase reaches 30 seconds, whichever comes first. The second condition cuts the owner off in the middle of a sentence: on 2026-11-24 twelve phrases were ended at exactly 30.0 seconds, and every broken request of that evening is among them. The fixed limit is raised and made a setting, a request that reaches it is not treated as finished, and the behaviour is checked interactively with the owner.
- **Sixth part, separate from the fifth: recognition starts while the owner is still speaking.** Today recognition begins only when the phrase has ended, so the wait is the end silence plus a recognition time that grows with the length (about 10 seconds for a 29-second phrase). The finished stretches of a long phrase are recognised in the background, so only the last stretch remains when the owner stops.

## Capabilities

### New Capabilities
- `focus-phrase`: marking the communicative focus of a spoken sentence and saying it apart from the surrounding words.
- `cross-session-speech`: who speaks, and with which opening words, when Claude sessions send each other messages.
- `session-voice-variants`: a small set of variants of the voice, one per session, that stay recognisably the same character.
- `scientific-frames`: sentence frames for spoken scientific text, taken from the structures of the Adjutant's original lines.

### Modified Capabilities
- `voice-mode`: new requirements on the length of a spoken request and on when recognition starts (fifth and sixth parts).
- `task-narration`: the requirement "A message from another session is announced with her line" gains the sender's name after the line.

## Impact

- `src/tts/text.ts`: parsing the mark; `tightenPauses` must keep the pauses that set the focus apart.
- `src/node/speak.ts`: rendering a sentence with a focus; sentence bounds for interruption stay one per sentence.
- `skills/spell` (`core.md`, `clear-speech-card.md`, `narrate.md`, `ukrainian.md`), `skills/clear-speech`, `skills/adjutant-online`: the rule for the writer.
- `skills/respell` and the stored last reading: the mark is kept in the stored text.
- `skills/clear-speech/references/adjutant-style.md` and `skills/spell/clear-speech-card.md`: the new frames (second part).
- The notifier (the VS Code extension and the Stop hook that speak a turn's closing message), `skills/spell/narrate.md` and `skills/adjutant-online`: the two cases of the third part. A shared marker under `~/.cache/adjutant-voice/` tells the notifier that a session is in voice mode.
- `src/effect/params.ts` (named variants as offsets from the default preset), `src/node/say.ts` and the notifier (which variant a session speaks with): fourth part.
- `scripts/voice-listen.py` and `scripts/voice_listen_test.py`: the phrase length limit (fifth part) and recognition of finished stretches during speech (sixth part).
- No new dependency. Prepared lines (`src/node/lines/`, `scripts/shape-line.py`) are not affected: a prepared line has its own measured pauses.
