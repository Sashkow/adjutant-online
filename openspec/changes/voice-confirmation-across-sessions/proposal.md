## Why

In voice mode a spoken request that changes something must pass the confirmation ritual ("Nuclear missile ready. … Say the action to confirm."). When the listening session forwards a spoken request to another session, nobody runs it: the sender does not act itself, and the receiver sees text written by a session, not speech. A misheard phrase can then reach a session that pushes, sends, deletes or kills with no one having confirmed it.

## What Changes

- **Provenance on every forwarded request.** A message one session sends another to ask for work carries a short header with `origin: voice | typed | session`. The origin is that of the owner's request that caused the message. It is kept when the sender paraphrases, and kept along a chain (A asks B, B asks C).
- **B, the fast path.** When the listening session expects a forwarded spoken request to change something, it runs the full ritual first, then sends the message with `origin: voice` and `confirmed: "<the phrase the owner said to confirm>"`. The receiver acts only within that confirmed scope.
- **C, the safety net (always on).** Before the receiver changes anything for a voice-origin request, it checks that a confirmation covers that action. If none does, or the action goes beyond the confirmed scope, it changes nothing and asks back in writing. The listening session voices the ritual for it and sends back the confirmation (the owner's words) or the cancellation. A wrong guess by the sender costs a round trip, never safety.
- **Graded strength.** Irreversible or outward actions (push, send, publish, delete outside git, kill, migrate) need the full ritual with the four-second abort window. An undoable file edit needs only "say the action".
- **Peer-talk reporting.** A confirmation question from another session is voiced as the ritual, not as the closing report. The one closing report still comes with the final reply.
- `typed` and `session` origins keep today's behaviour: the usual care, no ritual.

## Capabilities

### New Capabilities

- `cross-session-confirmation`: the provenance header on forwarded requests, the confirmed scope (fast path), the receiver's scope check and ask-back (safety net), the listening session voicing the ritual for another session, and the graded strength of confirmation.

### Modified Capabilities

- `peer-talk`: "The asker reports the exchange once" now says that a confirmation question arriving from the receiver is voiced as the ritual, and the report waits for the final reply.

## Impact

- `skills/adjutant-online/SKILL.md`: the confirmation section gains forwarding (fast path, header) and the receiver's rules (scope check, ask-back, voicing a relayed ritual). The receiver's rules must hold even when voice mode is off in the receiving session, so they also need a home every session reads (see design, open question 1).
- `voice.sh`: no new command expected. The receiver may read `voice.sh stop-requested` before acting so that a spoken "stop" still halts it.
- `terran-command-center`: the relay carries spoken **lines** (`Message.origin: owner | peer`), not requests between sessions. Those go through Claude Code's `SendMessage`, which has no custom fields. So the header lives in the message text and the relay needs **no change**, unless the owner wants requests to pass through the relay (open question 2).
- No new dependency. Purely instruction-level behaviour in the skills, plus the header convention.
