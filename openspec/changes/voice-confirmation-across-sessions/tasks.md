## 1. Settle the open questions

- [ ] 1.1 Get the owner's decisions on design open questions 1 to 6 and update design.md and the specs to match
- [ ] 1.2 Ask the terran-command-center session whether requests should pass through the relay (open question 2); if yes, split that work into a companion change in terran-command-center

## 2. Sender rules in the voice-mode skill

- [ ] 2.1 In `skills/adjutant-online/SKILL.md`, add "Forwarding a spoken request" beside the confirmation: the header format (Origin, Confirmed, Strength), copied unchanged along a chain
- [ ] 2.2 Add the fast path: a foreseen change runs the ritual (and the abort window for `full`) before sending, and nothing is sent on cancel or a stop
- [ ] 2.3 Add voicing a relayed "Confirmation needed": the transmission lines, the ritual, the abort window, the reply with the owner's words or "Cancelled"; it is not the closing report
- [ ] 2.4 Add the graded strength table (`full` and `light`) to the confirmation section, so own work and forwarded work use the same table

## 3. Receiver rules for every session

- [ ] 3.1 Write the receiver rules: the scope check before every change, the "Confirmation needed" reply format, acting only on covering words, `voice.sh stop-requested ||` before an irreversible action, nothing done on silence
- [ ] 3.2 Put them where a non-voice session reads them (per open question 1: a hook for peer-started turns, or a block in `~/.claude/CLAUDE.md`), and install it from `scripts/install-skills.sh`
- [ ] 3.3 Middle-of-chain rule: pass a confirmation question up and the answer down, silently

## 4. Missing header and teleport

- [ ] 4.1 Implement the chosen missing-header fallback (open question 3); if it uses "a listener is running", confirm that `voice.sh` exposes that or add a quiet status command
- [ ] 4.2 Implement the chosen teleport handling for a pending confirmation (open question 4)

## 5. Specs and checks

- [ ] 5.1 Update the `voice-mode` spec text if the strength table changes how a local commit is treated (open question 6)
- [ ] 5.2 Walk through every scenario in `specs/cross-session-confirmation` and `specs/peer-talk` with two live sessions, one in voice mode: a forwarded push, a stop in the window, a scope overrun (force-push), a wrong guess (clean-up means delete), a bare yes, a typed forward, and a chain of three
- [ ] 5.3 Run `openspec validate voice-confirmation-across-sessions` and fix what it reports
