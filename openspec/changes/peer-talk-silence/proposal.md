## Why

When one Claude Code session asks another, both of them speak about it today: the answering session announces "Receiving incoming transmission.", narrates its work, and its task-end notification is spoken whenever voice mode is off. The owner hears one errand two or three times, from sessions they did not address. With several projects running in parallel, and sessions asking each other in chains, this noise grows with every hop. The owner wants one voice per exchange: the session that asked.

This is split out of the Terran Command Center's `message-relay` change because it needs no relay and can be built first.

## What Changes

- A session working on a turn that another session started (a **peer-started turn**) speaks nothing about it: no "Receiving incoming transmission.", no narration lines, no spoken closing line, and the VS Code extension speaks no task-end notification for that turn, **always**, not only while voice mode is on. **BREAKING** for the owner's ears: the answering session's own closing line ("Adjutant online, three A. …") is no longer spoken.
- The **asking** session reports the exchange once, when the reply arrives: "Receiving incoming transmission." then "From <sender>." then the report.
- In a **chain** (A asks B, B asks C, …), each answering session includes in its written reply every exchange it had on the way, recursively, so the first asker holds the whole chain.
- The asker's report gives the **general meaning** by default and ends with "Ask me if you want the whole chain."; when the owner asks, it retells **every step in order**: who asked whom, what each replied.
- Every spoken line carries an **origin** (`owner` or `peer`) for a future relay; producers set it from the transcript's turn origin.

## Capabilities

### New Capabilities

- `peer-talk`: silence of peer-started turns, the asker's report, chains, summary then full chain, the origin tag.

### Modified Capabilities

- `task-narration`: "A message from another session is announced with her line" changes: the line is spoken by the session that receives a reply to its own question, not by a session that receives a request.

## Impact

- `vscode-extension/extension.js`: drop the `voiceModeActive()` condition on the peer-turn skip.
- `skills/spell/core.md`, `skills/spell/narrate.md`, `skills/adjutant-online/SKILL.md`: the rules above.
- `~/.claude/skills/spell/scripts/narrate.sh` and `say.js`: pass an origin tag (no behaviour change without the relay).
- Reinstall the skills and the extension from this checkout.
