## Why

When a reply from another session is announced, the sender is named by the session's own name. Many session names say nothing about what the session does ("ari-anatomy-6b"), and none says which project it belongs to unless the name happens to contain it ("Game commit" is in `ari-repos-as-buildings`). The owner asked (2026-12-18, typed in terran-command-center) for a short session name that hints at what the session is about, and then made it exact: the tab's name is that short name, no separate hint is kept, and the short name is said alone unless another session could be confused with it. With supervising and worker tabs coming (terran-command-center, change `comm-and-scv-tabs`), several sessions will answer from one project, and the owner must tell them apart by ear.

Later that day the owner widened it (typed in terran-command-center, relayed by its supervisor session): "when saying 'message from', say tab name, or if there are similar tabs or if tab name is not informative, say project name plus tab name or project name plus short description; short name for project is allowed." The owner had just heard "Message from Adjutant online, eight A." for a tab named "report check"; it should have been "Message from report check."

The same day the owner changed the announcement's wording to "Message from <sender>." and "I'm picking up a high number of transmissions from <sender>." The skills already say this; three specs still quote the old wording.

## What Changes

- The spoken sender is **the session's short name, which is its tab's name**: "Message from pole bending." The same name is used in "I'm picking up a high number of transmissions from <sender>."
- The project's name is put before it when another running session has the same or a similar spoken name ("check" and "checks", "name check" and "name checks", names that differ only in a short word or one letter): "Message from anatomy, pole bending."
- The project's name is also put before a tab name that says too little on its own, one made only of generic words such as tests, fixes, check, apply, explore, new or "apply:": "Message from ari gym, tests."
- A session whose tab has no name of its own ("claude", a shell's name, "-") is named by its project and a short description of what it does, a few plain words taken from the session's topic (its title): "Message from command center, comm and scv tabs." Without a usable topic, the project alone. The two-character suffix of an automatic session name ("6b") is read out only to tell apart sessions that would still sound the same.
- The project's name comes from the short spoken names in terran-command-center's `projects.yaml` where the project is listed, else from the folder name made speakable. It is never said twice: its words are taken out of a tab name it is put before.
- A new command, `voice.sh sender <from address or session name>`, prints the spoken sender, so the name is computed the same way every time and no session composes it by judgment.
- Nothing new is stored: there is no separate hint for a session. The topic is used only for a session whose tab has no name of its own, and it is shortened by fixed rules, with no model call.
- The naming applies to **every sender announced between sessions**, not only to worker (scv) sessions.
- The specs take the wording of 2026-12-18: the announcement is "Message from <sender>.", in one line with the first sentence of the report.

Not in this change: the extension's notification for a finished turn ("Message from <source>.", capability `notification-source`) keeps naming the project only for now (the owner decided on 2026-12-18 that it will use the tab's short name too, in a later change); announcing a message that a worker session sends on its own initiative; tab placement, closing and moving.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `cross-session-speech`: the announcement wording changes; new requirements say how the sender is named (the tab's name; the project before it to tell similar names apart or when the tab name says too little; the project and a short description for a tab with no name) and that a command computes it.
- `peer-talk`: the asker's report opens with "Message from <sender>." in place of "Receiving incoming transmission." and "From <sender>."
- `task-narration`: the line for a reply from another session is "Message from <sender>."

## Impact

- `scripts/voice-teleport.py` and `scripts/voice.sh`: the `sender` command; reading `projects.yaml`.
- `skills/spell/core.md`, `skills/adjutant-online/SKILL.md`: the sender is taken from `voice.sh sender`; reinstall the skills.
- `vscode-extension/messages.js`: `spokenSender` and the unused `peer` opening of `announce` still say "Receiving incoming transmission from …"; they are removed or brought into line.
- The open change `voice-confirmation-across-sessions` modifies the same `peer-talk` requirement with the old wording; whichever of the two is archived second must carry both edits.
- terran-command-center: `projects.yaml` is read from here (it is already named in the voice-mode skill); `comm-and-scv-tabs` makes the tab name a reliable short name for new tabs. A short project name such as "ari lab" exists only if that file lists it; the owner wanted more of them, and the terran-command-center session has added them (eight projects are listed). Project names are now heard only to tell senders apart or for a tab with no name.
