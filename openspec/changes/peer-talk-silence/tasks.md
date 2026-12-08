## 1. Extension

- [x] 1.1 `vscode-extension/extension.js`: skip the task-end notification of every peer-started turn, not only while voice mode is on; keep the log line
- [x] 1.2 Test for the hook logic: peer-started turn with voice mode off → no notification; owner turn → notification
- [x] 1.3 Bump the extension version, build the `.vsix`, install it

## 2. Skills

- [x] 2.1 `skills/spell/core.md`, standing habits: in a peer-started turn speak nothing; "Receiving incoming transmission." is said when a reply to this session's own question arrives, then "From <sender>." and the report; remove the answering session's spoken closing line
- [x] 2.2 `skills/spell/narrate.md`: no narration in a peer-started turn
- [x] 2.3 `skills/adjutant-online/SKILL.md`, "Messages from other sessions": a request from another session is handled silently (on screen only); a reply to this session's question is announced and reported
- [x] 2.4 Chain convention: a session answering a peer ends its written reply with "Exchanges on the way" (whom it asked, what, what came back, nested); the first asker reports the general meaning, ends with "Ask me if you want the whole chain." when the chain had more than one hop, and on request retells every step in order
- [x] 2.5 Reinstall the changed skills into `~/.claude/skills`

## 3. Origin tag

- [x] 3.1 `say.js`: accept `--origin owner|peer`, record it with the message, no effect on playback
- [x] 3.2 `narrate.sh` and `read-aloud.sh`: pass `--origin`

## 4. Check

- [x] 4.1 Session A asks session B with voice mode off: B is silent (no notification); A announces and reports
- [x] 4.2 Same with voice mode on in A
- [x] 4.3 Chain A → B → C: only A speaks; the summary ends with the offer; "yes" gives every step in order
- [x] 4.4 `openspec validate peer-talk-silence`

## 5. Multiple transmissions

- [x] 5.1 When a session asks several sessions at once, or an exchange has several rounds with other sessions, the asker's report opens with the spoken line "I'm picking up a high number of transmissions." (the owner's choice, 2026-12-08; it follows the game's Norad II line "I'm picking up a high number of Confederate transmissions going back and forth"; no recording of it is unpacked, so it is spoken by the voice, after the com-link blip of 5.2) in place of "Receiving incoming transmission.", which it replaces in this case only; a single exchange keeps the usual opening. Write it into `skills/spell/core.md`, `skills/adjutant-online/SKILL.md` and `fanservice.md` as fits, and reinstall the skills
- [x] 5.2 The com-link sound before that line (reopened from 5.1, 2026-12-08): the owner's sound is neither the single nor the double beep; candidate `combeep1.wav` (game file, 0.25 s, three pulses at 1205 Hz, "tu-ru-ru"). The owner chose the blip that precedes the line in the Norad II briefing (t6b00tad.wav, 4.64 s: two pulses on 3041 Hz with a 1515 Hz undertone, 0.125 s, then 0.29 s silence), not combeep1. Synthesised as `comlink()` in `src/effect/intro.ts` (test in `intro.test.ts`), `say.js --comlink`, `narrate.sh --keep --comlink`; skills updated and reinstalled. Under the words, the briefing's data chatter: `chatter()`/`withChatter()` (short 40–80 ms tones from 1396, 1536, 1704, 1880, 2417, 2660, 2955, 3266 Hz, fixed seed, 0.12 of the voice), measured in the pauses of t6b00tad.wav from 5.0 to 16.1 s; the owner judged it "very close" (2026-12-08)
