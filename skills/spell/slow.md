# Slow reading, and reading paragraph by paragraph

When talking to the owner about these sounds, say "short beep" or "blip", never "tone": he took "tone" to mean a change in the voice.

The owner's habits, asked for by voice on 2026-12-10 (OpenSpec change `paced-reading`).

## Slow reading

Use it when the owner asks to read something "slowly" or "more slowly", in voice mode or with `/spell slowly`. Never use it otherwise: a plain `/spell` or an ordinary answer keeps the usual pace and gets no beeps inside paragraphs.

Prepare the text with steps 1 to 3 of `core.md`, then:

- **One short sentence per line.** Split a long written sentence into short spoken ones, for the reading only; the written text on screen is not changed. A blank line still separates paragraphs.
- **`[hard]` at the start of a line** (after `[topic: …]`, if there is one) marks a hard part: a hard concept, a word that is hard to say or hear, or a long, hard sentence. It gets a long pause after it (7 s) and **no beep**: the owner heard the beep after hard lines and asked to remove it (2026-12-10). After an ordinary line there is a shorter pause (2.5 s), also with no beep. Mark at most about one line in three, and nothing in a short, plain passage.
- **`[new]` straight before a new term** sounds the short beep (the paragraph blip) just before the term, so the owner pays attention to it. A new term is one that is not widely known, or one he is not expected to know. Mark only its first use. Prefer wording that puts the term at the start of a sentence ("A new term. [new] Isoform switching. A gene changes which version of itself it makes."). A `[new]` in the middle of a sentence also works, but the sentence is then spoken in two parts. A line that explains the new term may also be `[hard]`.
- **A new term of several words** is written `[new: nuclear norm minimization]`: the beep comes before it, and its words are said one by one, a little slower, with a short silence between them, so each word is heard. The owner asked for this after hearing "nuclear norm minimization" said almost as one word (2026-12-10). A one-word term keeps the plain `[new]` form. Put only the term inside the brackets, not the words around it.
- Scope of the beep before a new term: **slow reading only** (the owner's answer, 2026-12-10). It does not go into ordinary speech or narration.

Speak it with the slow mode of the reading script, in the background, as in step 4:

```bash
~/.claude/skills/spell/scripts/read-aloud.sh --slow <<'ADJUTANT'
[topic: isoforms] The study compares two groups of patients.
A new term comes next. [new: isoform switching].
[hard] A gene changes which version of its message it makes, without making more of it.

[topic: the results] Then come the results.
ADJUTANT
```

`--stop`, a spoken stop and `/respell` work as for any reading; `/respell` repeats a slow reading slowly. `ADJUTANT_SLOW_PAUSE` and `ADJUTANT_SLOW_HARD_PAUSE` (seconds) change the pauses when the owner asks for shorter or longer ones.

## Reading paragraph by paragraph

Use it when the owner asks to read a document "paragraph by paragraph". A paragraph is the document's own paragraph; a heading is read together with the paragraph after it. Keep the list of paragraphs and the current number in mind for the rest of the conversation.

For each paragraph:

1. **On screen first:** the paragraph's written text as a quotation, then any notes about it, such as what is out of date or what contradicts the source. Notes are written only, never spoken unless he asks for them.
2. **Speak** "Paragraph three." then the paragraph (made speakable as in `core.md`; slowly, with `--slow`, if he asked for that as well), then "Shall I continue?". End the turn and wait.

His next phrase answers the reading:

| He says | Do |
|---|---|
| "continue", "next", "yes" | the next paragraph, the same way |
| "repeat", "again" | the same paragraph, word for word (`read-aloud.sh --again`), then "Shall I continue?" again |
| "the first half" | the first half of the paragraph's sentences (rounded up), then "Shall I continue?" |
| "read the rest" | all the remaining paragraphs as one reading, each with its number, and no "Shall I continue?" between them |
| a question about the paragraph | answer it, keep the place, then "Shall I continue?" |
| "stop", or something unrelated | stop the reading mode and handle the phrase |

After the last paragraph, say "End of document." instead of "Shall I continue?".
