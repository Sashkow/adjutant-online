## Why

On 2026-12-10, at about 00:25 Kyiv time, the owner asked by voice (in a session of the gene-expression project) for two reading habits, and asked for them to be saved "as a proposal in Adjutant Online". As the speech recogniser heard him:

> "The idea was, when I asked to read it slowly, you do like after some hard concept or hard to read word or some new term, or just after like long hard sentence, you do short beep the same as you do when new paragraph starts and also yes do a bit longer pauses between hard parts of the text. Can you save this? And also when I ask read paragraph by paragraph you do what you just said ..."

Background, so it is not misread. Earlier the same night he asked for "pauses with a short beep where the hard sentence ends", then for a re-read "slowly, without additional beep sounds". The other session took the second request to mean "never beep". Tonight he made it clear that a tone after hard parts **is** wanted, and that it should be the existing paragraph tone, not a new sound. A likely cause of the complaint (an inference, not his words): the temporary script used that night sent each line through `narrate.sh --keep`, and `narrate.sh` opens every line after the first with the paragraph blip. So every sentence got a beep, not only the hard ones.

Today nothing supports either habit. `read-aloud.sh` reads paragraphs back to back. `narrate.sh` puts a blip before every line. Neither stops to wait for the listener.

## What Changes

- **Slow reading.** When the owner asks to read something "slowly" or "more slowly", the text is spoken one short sentence at a time. Long written sentences are split into short spoken ones for the reading only; the written text is not changed. After each ordinary sentence comes a pause a little longer than usual, with no tone. After a hard part (a hard concept, a word that is hard to say or hear, or a long, hard sentence) comes a longer pause, with no beep: the first version sounded the paragraph blip there, and after hearing it the owner asked to remove it (2026-12-10, about 01:35 Kyiv). Before a new term (one that is not widely known, or one the owner is not expected to know), the paragraph blip sounds just before the term, so that he pays attention to it; this is for slow reading only (his rule and answer, 2026-12-10, about 00:58 Kyiv). A new term of several words is said word by word, a little slower, so each word is heard (his request, about 01:55 Kyiv).
- **Reading paragraph by paragraph.** When the owner asks to read a document "paragraph by paragraph", each paragraph is announced ("Paragraph three."), read, and closed with "Shall I continue?". Then the session waits. "Continue" or "next" reads the next paragraph. "Repeat" or "again" re-reads the same one, word for word. "The first half" reads half of it. "Read the rest" reads on to the end without stopping. A question about the paragraph is answered, and the place is kept. The paragraph's written text is shown on screen, with any notes about it (what is outdated, what contradicts the source).
- The two can be combined: "read it paragraph by paragraph, slowly".
- Outside voice mode, slow reading is used when `/spell` is given a request to read slowly as a parameter (`/spell slowly`), as `fanservice` is given now.
- **Voice mode, two habits the owner agreed to (2026-12-10).** When a phrase is plainly addressed to someone else (for example, he is on a phone call), the session stays silent and writes one line on screen; "Please repeat." is kept for phrases meant for the session that cannot be understood. When a line already spoken turns out to be false, the session corrects it aloud at once, before retrying.
- `read-aloud.sh` gets a slow mode, and the speaker can play the paragraph blip after a line as well as before it. The skills say when to use them.

## Not in scope

- Asking the owner aloud when a multi-step task needs his action (open a page, log in). He thinks this is already the default. The `adjutant-online` skill does not contradict it: it asks for confirmation aloud and speaks questions that only the user can answer. So nothing changes here.

## Capabilities

### New Capabilities
- `slow-reading`: how a reading asked for "slowly" is split and paced, with a longer pause after hard parts and the paragraph blip before a new term.
- `paragraph-reading`: reading a document one paragraph at a time, waiting after each one, and the spoken commands that move through it.

### Modified Capabilities
- `voice-mode`: speech addressed to someone else gets no spoken answer, and a false spoken line is corrected aloud at once (added requirements).

## Impact

- `src/node/say.ts` (and its CLI build): play the line with no opening tone, and an option to append the paragraph blip after the speech.
- `skills/spell/scripts/read-aloud.sh`: a `--slow` mode (one line is one spoken unit, a `[hard]` marker, pauses, stop checks). `--again` and `--stop` keep working.
- `skills/spell/core.md` (or a new `skills/spell/paced.md` it points to): how to prepare a slow reading and how to read paragraph by paragraph.
- `skills/adjutant-online/SKILL.md`: in voice mode, how the commands that move through a paragraph reading ("continue", "repeat", "the first half", "read the rest") are understood.
- `skills/spell/SKILL.md`: the `slowly` parameter.
- `skills/spell/narrate.md`: a false milestone line is corrected aloud at once.
- `scripts/offline-check.sh`: a short slow reading with one hard line.
