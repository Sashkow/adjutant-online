## Context

- The confirmation ritual lives in `skills/adjutant-online/SKILL.md` ("Requests that change something") and in the `voice-mode` spec ("Risky spoken requests are confirmed aloud", "A spoken stop halts the work"). It covers only work the listening session does itself.
- Sessions talk to each other through Claude Code's `SendMessage`. The receiving turn is peer-started (`turnOrigin: "peer"`) and silent (`peer-talk` spec). Only the first asker speaks, and chains are passed back in writing.
- The terran-command-center relay queues and plays **spoken lines** from every session. Its `Message.origin` (`owner | peer`) says which turn made a line, so peer lines can be dropped. It does not carry requests between sessions.
- `voice.sh stop-requested` and `voice.sh abort-window` read machine-wide state under `~/.cache/adjutant-voice/`, so any session can see a spoken stop.
- Every session belongs to the same owner, on one machine.

## Goals / Non-Goals

**Goals:**
- No change is made for a spoken request unless the owner confirmed it aloud, whichever session does the work.
- The safety holds even when the sender guesses wrong about whether a change will happen.
- At most one extra round trip in the common case. None when the sender foresaw the change.

**Non-Goals:**
- Authenticating sessions. The header is a convention between the owner's own sessions, not a security boundary against a hostile process.
- Confirming typed requests, or requests a session starts on its own (`typed`, `session`).
- Changing how the relay plays lines.

## Decisions

### D1. The header is plain text at the top of the message
`SendMessage` takes only text, so the provenance travels as the first lines of the message:

```
Origin: voice
Confirmed: "yes, push the release branch to main"
Strength: full
---
<the request>
```

`Confirmed` and `Strength` are present only after a ritual. `Strength` is `full` (irreversible or outward) or `light` (undoable edit). A session that forwards further down a chain copies `Origin`, `Confirmed` and `Strength` unchanged, even when it rewords the request.
*Alternative:* a JSON envelope. Rejected: harder for the owner to read on screen, and no tool parses it anyway.

### D2. The sender confirms before forwarding when it expects a change (B)
If the listening session judges that the forwarded request will change something, it runs the ritual before sending. For `full` strength that includes the launch line and `voice.sh abort-window 4` in the listening session. Only then does it send, with `Confirmed` set to the owner's confirming words. If it expects no change (a question, a status check), it sends `Origin: voice` with no `Confirmed`.

### D3. The receiver checks scope before every change (C)
Before any action that would need the ritual had the owner spoken to it directly, a session answering a voice-origin message asks whether the `Confirmed` phrase and the request text cover this action. Covered means the same kind of action on the same target: "push to main" does not cover "force-push" or "push to release", and "edit the README" does not cover "commit". If the action is not covered, or there is no `Confirmed`, the receiver changes nothing, writes back, and ends its turn:

```
Confirmation needed
Strength: full
Action: <one plain sentence: what will be done, to what>
```

When the answer comes back with `Confirmed: "<owner's words>"`, the receiver re-checks the scope against the new phrase. It runs `voice.sh stop-requested || <action>` immediately before an irreversible action, so a stop said meanwhile still halts it. A cancellation, or no answer, means nothing is done.
*Why receiver-side:* only the receiver knows the exact action at the moment of acting. The sender's guess is an optimisation.

### D4. The listening session voices a relayed ritual
A "Confirmation needed" reply is not the exchange's closing report. The listening session says "Receiving incoming transmission.", "From <sender>.", then the ritual ("Nuclear missile ready.", the action, "Say the action to confirm."). The next phrase decides it exactly as for its own work: a bare "yes" is not enough. On acceptance with `full` strength it says the launch line and runs the abort window before replying. It replies with `Confirmed` and the owner's words, or "Cancelled". In a chain, the middle session passes the question up and the answer down without speaking (`peer-talk`).

### D5. Graded strength
`full`: push, send, publish, delete outside git, migrate, kill, install. These get the whole ritual and the abort window. `light`: file edits git can undo, and local commits. Here the owner still has to say the action, but there is no launch line and no window. This follows the existing split in the skill (abort window for irreversible actions, an immediate start for edits). A commit stays `full` until the owner decides otherwise (open question 6).

### D6. A missing header
A message with no header is treated as `session` origin (usual care). Because a forgetful sender could slip a spoken request through, the receiver also treats a header-less request as voice-origin for `full`-strength actions while a voice listener is running (`voice.sh` reports one). See open question 3.

## Risks / Trade-offs

- [The sender forgets the header] → D6's fallback for irreversible actions, and the sender's rule is written next to the ritual itself.
- [The receiver judges scope too loosely] → The rule is "same kind of action on the same target". When in doubt, ask back: a round trip is cheap.
- [The rules are not loaded in the receiving session] → The receiver may not be in voice mode, so `adjutant-online/SKILL.md` is not in its context. The receiver rules need a home every session reads (open question 1).
- [The voice moved by teleport between ask and answer] → The original sender no longer hears. It must hand the question to the session that now holds the microphone, or refuse (open question 4).
- [An ask-back is left hanging] → The receiver acts only on an explicit `Confirmed`. Silence means nothing happens.
- [Two rituals in a row, sender then receiver] → Only when the sender's guess was too narrow. That cost is accepted.

## Migration Plan

Instruction-only. Install the updated skills with `scripts/install-skills.sh`. Rollback is reverting the skill text. Messages without a header keep working (D6).

## Open Questions

1. **Where the receiver's rules live.** Options: a short block in `~/.claude/CLAUDE.md` installed by `install-skills.sh`; or a `UserPromptSubmit` hook that adds the rules as context to peer-started turns only. The hook is preferred if it can see `turnOrigin`.
2. **Relay involvement.** This design keeps requests in `SendMessage` and leaves the relay unchanged. Should requests and confirmations instead pass through the relay (new fields `origin`, `confirmed` on a new request type), so the relay can enforce them? Ask the terran-command-center session.
3. **The fallback for a missing header**: keep D6 (assume voice for `full` actions while listening), or trust the header alone?
4. **Teleport during a round trip**: forward the confirmation question to the session now holding the microphone, or answer "voice moved; cancelled"?
5. **Expiry**: should a `Confirmed` phrase expire (say after ten minutes, or after the receiver's turn ends), so a later turn cannot reuse it?
6. **Strength of a local commit**: `full` (as today, "cannot be undone" in the skill) or `light`?
