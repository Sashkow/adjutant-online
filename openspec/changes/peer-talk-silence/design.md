## Context

Today (slim checkout):

- `vscode-extension/extension.js:176-177` skips the task-end notification of a peer-started turn only while voice mode is on (`hook.peerOfTurn` and `hook.voiceModeActive`).
- `skills/spell/core.md` (standing habits) says a session that receives a message from another session says "Receiving incoming transmission." before acting, and a session answering another session begins its spoken closing line with its own name.
- `skills/adjutant-online/SKILL.md` ("Messages from other sessions") has the voice-mode session announce every incoming message.

So an errand between two sessions is heard from both. The owner decided (2026-12-08) that only the session that asked speaks, chains are passed back and retold by the first asker, summary first and the full chain on request. This is the part of the Terran Command Center's `message-relay` design that needs no relay; it is built first.

## Goals / Non-Goals

**Goals:** one spoken report per exchange, from the asker; silence of peer-started turns with or without voice mode; chains retold; an origin tag ready for the relay.

**Non-Goals:** the relay, focus and inboxes (Terran Command Center); changing how messages are sent between sessions.

## Decisions

### D1. Silence is a skill rule plus one extension condition
A session knows when its current turn was opened by another session's message (the prompt says so). The skills tell it to speak nothing in such a turn: no `narrate.sh`, no `read-aloud.sh`, no closing line. The extension's notification is blocked by removing the `voiceModeActive()` condition, so `peerOfTurn` alone decides. Alternative: detect peer turns inside `narrate.sh`; rejected for now, the script has no reliable view of the turn, and the skill rule is enough.

### D2. "Receiving incoming transmission." moves to the asker
The owner's standing habit (the line when a message from another session arrives) is kept but moves: it is said when a **reply** arrives to this session's own question, which is exactly the moment the asker reports. A session receiving a **request** says nothing. This keeps the line in use and keeps one voice per exchange.

### D3. Chains are a reply convention
A session answering a peer writes, at the end of its reply, a short "Exchanges on the way" section listing whom it asked, what, and what came back, nested for deeper hops. The first asker keeps it in its context; "the whole chain" is read from it. No new files or state.

### D4. Origin tag
`narrate.sh` and `read-aloud.sh` pass `--origin owner|peer` to `say.js`, which records it on the message for a relay and otherwise ignores it. In practice a peer-started turn speaks nothing, so `peer` lines appear only by mistake; the tag lets the relay drop them anyway.

## Risks / Trade-offs

- [A model forgets the silence rule in a peer-started turn] → Lines are spoken as today; the extension block still stops the notification, and the relay (later) drops `peer` lines.
- [A question only the owner can answer arises in a peer-started turn] → It goes into the written reply; the asker reports it ("Priority alert! …"), so it is not lost.
- [Owner wants to hear the answering session's own words] → "Ask me if you want the whole chain." gives every step in order.

## Migration Plan

Edit skills and the extension in this checkout, reinstall skills (`scripts/install-skills.sh`, or the changed skills only) and the extension (`.vsix`), reload VS Code windows. Rollback: reinstall the previous versions.

## Open Questions

- Whether the voice-mode session, when it is itself asked by another session, should still show the request on screen (it should; nothing is spoken).
