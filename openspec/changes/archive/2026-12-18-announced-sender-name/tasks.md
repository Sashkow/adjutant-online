## 1. Settle

- [x] 1.1 Get the owner's answers to the design's open questions and record them (design D8: the turn notification, the short project names, the test for confusion)
- [x] 1.2 Agree with terran-command-center on reading `projects.yaml` from here and on which short names it will list (the supervisor session confirmed reading it on 2026-12-18; eight short names listed)
- [x] 1.3 Record the owner's widening of 2026-12-18: similar names, generic tab names, a short description for unnamed tabs (design D9)

## 2. The name

- [x] 2.1 In `scripts/voice-teleport.py`: read the projects file (`ADJUTANT_PROJECTS_FILE`, simple parser, missing file allowed) and give a project's spoken name
- [x] 2.2 The short name: the tab's name unless default, at most four words; for a default tab the project and a short description from the topic (filler and project words removed, at most four words), else the project alone
- [x] 2.3 Telling apart: the project before a tab name that another running session's spoken name equals or is similar to (plural, short word, one letter), and before a tab name made only of generic words, with the project's words removed from the tab name; the suffix of an automatic name when names still sound alike
- [x] 2.4 `voice.sh sender <from>…`: by address (process id) or name, unknown sender, two senders, three or more
- [x] 2.5 Unit tests with a fake registry, fake tabs and a fake projects file, one per spec scenario

## 3. Skills and extension

- [x] 3.1 `skills/spell/core.md` and `skills/adjutant-online/SKILL.md`: the sender is the output of `voice.sh sender`, unchanged
- [x] 3.2 `vscode-extension/messages.js`: remove or bring into line `spokenSender` and the unused `peer` opening of `announce` ("Receiving incoming transmission from …"), with their tests
- [x] 3.3 Reinstall the skills with `scripts/install-skills.sh`

## 4. Wording in the specs

- [x] 4.1 Skills, README and `narrate.sh` carry "Message from <sender>." and "I'm picking up a high number of transmissions from <sender>." (done 2026-12-18, before this change)
- [x] 4.2 Update the `peer-talk` delta of `voice-confirmation-across-sessions` to the new wording, or merge its sentence about confirmation into this change's delta if it is archived first

## 5. Check

- [x] 5.1 `openspec validate announced-sender-name`
- [ ] 5.2 Propose the follow-up change: the turn notification uses the tab's short name (decided 2026-12-18) — left open at archive: not proposed yet; it is follow-up work, not part of this change
- [x] 5.3 Live: a reply from a session with a named tab (the tab "report check" is "Message from report check."), from one with a generic tab name, from one with a default tab and a topic, from two sessions with similar tab names, and from two unnamed sessions in one project (owner listens) — passed 2026-12-18: the owner heard "Message from report check." and confirmed it
