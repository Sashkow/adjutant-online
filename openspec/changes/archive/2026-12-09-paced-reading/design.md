## Context

The speaker already has a short tone between paragraphs: `say.js --blip`. `read-aloud.sh` uses it to open every paragraph after the first, and `narrate.sh` uses it for every line after the first. The temporary script used on 2026-12-10 (kept here because the original was in a scratchpad that will be lost) spoke one line at a time and paused, but it had no tone of its own. Because it spoke through `narrate.sh`, every line got the blip anyway:

```bash
# paced.sh FILE : speak each line; "H|" lines get a long pause
N=~/.claude/skills/spell/scripts/narrate.sh
V=/home/shivers/thoughtbubble/adjutant-online-slim/scripts/voice.sh
ST=~/.cache/adjutant-voice/narration/$CLAUDE_CODE_SESSION_ID
$N --start >/dev/null
while IFS= read -r line; do
  [ -z "$line" ] && continue
  $V stop-requested && exit 0
  hard=""; case "$line" in "H|"*) hard=1; line="${line#H|}";; esac
  $N --keep "$line" >/dev/null
  p=$(cat "$ST/last.pid" 2>/dev/null)
  while [ -n "$p" ] && kill -0 "$p" 2>/dev/null; do sleep 0.2; done
  if [ -n "$hard" ]; then sleep "${HARD_PAUSE:-7}"; else sleep "${PAUSE:-2.5}"; fi
done < "$1"
```

The owner accepted 2.5 s after ordinary lines and 7 s after hard ones as the defaults (2026-12-10, about 00:55 Kyiv).

## Goals / Non-Goals

**Goals:** the tone is heard after hard parts only; the pauses are long enough to think; stop, `/respell` and notification interruptions keep working; paragraph reading waits for the owner after each paragraph.

**Non-Goals:** a new sound; changing the written document; deciding automatically, from text statistics, what is hard (the session judges it, as it judges topics now).

## Decisions

1. **Slow mode lives in `read-aloud.sh`, not `narrate.sh`.** Narration is for task milestones. It drops stale lines and blips every line. A reading needs every line, in order, and it must be repeatable with `--again`. `read-aloud.sh --slow` reads standard input line by line: each non-blank line is one spoken unit, and a blank line still marks a paragraph.
2. **The session marks the hard lines.** A line that opens with `[hard]` is a hard part; the marker is not spoken. It goes after `[topic: …]` and `[voice: …]` when those are present. The session splits long sentences and places the markers when it prepares the text, as it already rewrites text for the ear.
3. **A hard line gets only the long pause; no beep.** The first version sounded the paragraph blip after each hard line (`say.js --tail-blip`). After hearing it on 2026-12-10 (his abstract, 35 lines, 9 of them hard), the owner said: "remove the beep after the hard line ... except that you wait more after hard line". Slow lines are now played with `--plain` (no opening sound). The first line of a reading keeps the double beep, and the first line of each later paragraph keeps the opening blip. `--tail-blip` stays in the speaker but the reading no longer uses it.
   - He had also understood "tone" as a change in the voice, not a beep. The skill text therefore says "short beep" or "blip".
4. **Pauses.** After an ordinary line, `ADJUTANT_SLOW_PAUSE` (default 2.5 s). After a hard line, `ADJUTANT_SLOW_HARD_PAUSE` (default 7 s). Between paragraphs, the hard pause. Each line is prepared while the one before plays (as now), so a pause does not grow by the rendering time.
5. **Stopping.** Before each line, `read-aloud.sh --slow` checks `voice.sh stop-requested` when voice mode is on, and `read-aloud.sh --stop` ends it during a pause as well as during speech.
6. **Paragraph reading is skill behaviour, not a script.** Each paragraph is a separate `read-aloud.sh` call (with `--slow` if slowness was asked for). The opening "Paragraph N." and the closing "Shall I continue?" are part of the text. The session keeps the document's paragraphs and the current number in the conversation. "The first half" is the first half of the paragraph's sentences, rounded up. "Read the rest" reads the remaining paragraphs as one reading, with no "Shall I continue?". A paragraph is the document's own paragraph (a blank line in text or Markdown). A heading is read together with the paragraph that follows it.
7. **On screen.** Before each paragraph is spoken, its written text is shown as a quotation, with notes after it: what is out of date, and what contradicts the source the owner is checking against. Notes are written only, never spoken unless he asks.

5a. **The tone before a new term** (the owner's rule, 2026-12-10, about 00:58: "Do it not after the term, but before the term, so I like to heighten my attention to the new concept"; scope "Only in slow reading."). The session writes `[new]` straight before the term. The speaker turns it into a sentence boundary with the paragraph blip in the gap, inside the same audio file (`splitAtNewTerms` in `src/tts/text.ts`). A marker in the middle of a sentence splits the sentence there, so the skill prefers wording that puts the term at the start of a sentence. The speaker honours `[new]` in any text. The slow-reading-only scope is kept in the skill (`skills/spell/slow.md`), in one line, so it is easy to change.

5b. **A new term of several words is said word by word** (the owner, 2026-12-10, about 01:55: "if the new term consists of several words ... read it as more distinctly"). The session writes `[new: nuclear norm minimization]`. The speaker gives the term a piece of its own (after the beep) and synthesises each word alone at 0.85 of the speaking rate. It skips the pause tightening and joins the words with no extra gap: the silence the model leaves around a single word comes to 0.25-0.4 s. Measured on the voice without echo (silences longer than 40 ms, below 3 % of the peak): the term said in one go, only slower, or with commas between the words showed **no** gap between the words. Said word by word, it showed gaps of 250-490 ms. Trade-off: each word alone may end with a slight falling pitch, like the end of a sentence; that also helps it stand apart. If he finds it too choppy, the next step is commas at a slower rate with the pause tightening switched off. The owner heard "Imputation uses [new: nuclear norm minimization]." in a slow reading and accepted it as it is: "Yes, it's awesome!" (2026-12-10). No fallback is needed.

## Risks / Trade-offs

- Too many `[hard]` markers bring back the "too many beeps" complaint. The skill should mark at most about one line in three, and none in a short plain passage.
- Long pauses can make it unclear whether the reading is still going. The default stays at 7 s, and he can ask for "shorter pauses".

## Decisions settled with the owner

On 2026-12-10, at about 00:55 Kyiv time, the owner was asked four questions through the session that relayed the request. As the recogniser heard him: "Yes, on all four. On the last one, yes, if the spell command contains the request to spell slowly as a parameter of the skill."

1. **Pauses.** 2.5 s after an ordinary sentence and 7 s after a hard part are the defaults (decision 4).
2. **Speech addressed to someone else gets no spoken answer.** When a phrase is plainly addressed to someone else (for example, the owner is on a phone call), the session says nothing and writes one line on screen for the phrase. "Please repeat." is kept for a phrase that is meant for the session but cannot be understood. This changes `skills/adjutant-online/SKILL.md`. The other session raised this point; the owner agreed to it.
3. **A false spoken line is corrected aloud at once.** When something already said aloud turns out to be false (for example, a release announced as published when the request had failed), the session says the correction aloud before it retries or does anything else. This changes `skills/adjutant-online/SKILL.md` and `skills/spell/narrate.md`. The other session raised this point; the owner agreed to it.
4. **Slow reading outside voice mode.** It works with `/spell` when the command includes a request to read slowly, as a parameter in the way `fanservice` is one (`/spell slowly`, "spell it slowly"). It is not turned on otherwise.
