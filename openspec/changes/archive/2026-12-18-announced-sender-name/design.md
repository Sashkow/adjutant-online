## Context

A session that asked another session a question announces the reply. Since 2026-12-18 the skills say: "Message from <sender>." in one line with the first sentence of the report, or "I'm picking up a high number of transmissions from <sender>." for several. The session composes `<sender>` itself from the `from-name` of the message, with a number at the end said in words.

What is known about a sender today, from `voice.sh sessions` (one line per session: name, state, project, tab, topic):

| name | project | tab | topic |
|---|---|---|---|
| `ari-anatomy-6b` | ari-anatomy | - | - |
| `ari-anatomy-e8` | ari-anatomy | pole bending | - |
| `Game commit` | ari-repos-as-buildings | game owner | Game commit |
| `Saving session results to files` | terran-command-center | gpu needs | Saving session results to files |
| `ari-3d-mesh-2a` | ari-3d-mesh | claude | - |

The session's name is either automatic (the folder name and two characters) or equal to the topic. The project is always known. The tab name is the owner's or a supervisor's own words where it was set, and "claude", "-" or a shell's name where it was not. Supervisors in terran-command-center open worker tabs with `voice.sh open-session <repo> <tab>`, and `comm-and-scv-tabs` requires that tab name to be a short hint of the tab's purpose.

The owner's decision (2026-12-18, relayed by the terran-command-center session): "I meant that tab name itself would be a hint, no separate hint needed. Do short session name instead if there is no other session that it could be confused with."

Short spoken project names are kept in `/home/shivers/thoughtbubble/terran-command-center/projects.yaml` (`name`, `aliases`, keyed by folder name). It lists eight projects (D8).

## Goals / Non-Goals

**Goals:**
- The owner hears, in a few words, which session a reply comes from.
- The name is the same every time, computed by a command, with no model call and no stored state.
- A project name is said only to tell similar names apart, before a tab name that says too little, or for a tab with no name; a suffix only when nothing else tells senders apart.

**Non-Goals:**
- The notification for a finished turn (`notification-source`) is unchanged here; it takes the tab's short name in a later change (D8).
- No renaming of Claude Code sessions or of terminal tabs, and no separate hint kept for a session.
- No change to which session speaks (`peer-talk`).

## Decisions

### D1. The short name is the tab's name

The spoken sender is the tab's name made speakable, alone: "Message from pole bending." A tab name counts when it is not a default: not empty, not "-", not "claude", not a shell's name, not a "Task - …" name (the test `meaningfulTerminal` already makes in the extension). At most its first four words are said.

### D2. The project is added to tell senders apart and to a name that says too little

The project's name, a comma (a short pause) and the tab name are said in two cases:

1. **Similar names.** Another running session's spoken name (by D1 or D3, before any project is added) is the same as this tab name or sounds similar to it. Two names are similar when, after lowering capitals, dropping punctuation, dropping a plural "s" from words of four letters or more, and dropping words of three letters or fewer (unless that leaves nothing), they are equal or differ in one letter. So "check" and "checks", "name check" and "name checks", "report check" and "a report check", and "pole bending" and "pole binding" are similar; "report check" and "outcome lines" are not. A tab name is compared both as it is and without its project's words, so "ari anatomy poles" in `ari-anatomy` and "poles" in `ari-gym` are told apart. All running sessions are compared, not only those in the exchange, so a name means the same session from one announcement to the next while the set of sessions is unchanged.
2. **A name that says too little.** Every word of the tab name is a generic word: test(s), fix(es), check(s), apply, explore, new, tab, main, work, task(s), run, debug, review, propose, archive, temp, misc, scratch, wip, todo, dev, build, session, claude. "apply:" is "apply". Such a tab is "ari gym, tests". A tab name with one word that is not generic ("report check") is said alone.

The project is not said twice: when the tab name contains the project's words (the folder's words or the short name), they are removed from it: tab "ari anatomy poles" in `ari-anatomy`, when it must be told apart, is "anatomy, poles".

The similarity test is fixed rules, not a judgment of sound: it catches plurals, an extra short word and a one-letter change, and nothing wider, so it never puts a project before names that are plainly different.

When two names still sound alike after the project is put before them (the same tab name in the same project), the suffix of an automatic session name is added where there is one ("adjutant, apply, four eight"); otherwise they stay alike, and the written report shows the session's real name. Supervisors avoid the case by giving tabs different names.

### D3. A tab with no name: the project and a short description

A session whose tab has a default name is named by its project and a short description of what it does, taken from its topic (the title Claude Code keeps for the session, as `voice.sh sessions` shows it): "Message from command center, comm and scv tabs." The description is the topic made speakable and lowered, without filler words (openspec, opsx, claude, session, sessions, task, tasks, mode, the, a, an) and without the project's words, at most four words. A topic that is empty, that is only the automatic session name, or that leaves no words after this gives no description, and the session is named by its project alone: "Message from anatomy." No model is called for the description.

The project's name is `projects.yaml` `name` when the folder is listed there, else the folder name made speakable by the existing rule. The file's path is `ADJUTANT_PROJECTS_FILE`, default the terran-command-center path; a missing or unreadable file is not an error. The file has a simple shape, so it is read without a YAML library.

When two running sessions would still have the same or a similar spoken name, the two characters that end each automatic session name are added, said one by one: "anatomy, six B".

The topic was rejected for this at first (the owner wanted the tab name as the only hint); the owner's request of 2026-12-18 (D9) brought it back, for unnamed tabs only, where it is the only hint there is.

### D4. One command computes the name

`voice.sh sender <from>` prints the spoken sender on one line and exits 0. `<from>` is the `from` address of the message (`uds:/run/user/…/cc-socks/<pid>.sock`, matched by process id) or a session name. For an unknown sender it prints the given name made speakable, with a number at the end in words as today, and exits 0: an announcement must never fail for want of a name. With several arguments it prints the joined form (D5).

The skills tell the session to run it and use the output unchanged. `voice.sh sessions` keeps its five columns, since terran-command-center reads them.

### D5. Several senders

One sender: its name. Two: both names joined by "and" ("pole bending and game owner"). Three or more: "<number> sessions". This is for "I'm picking up a high number of transmissions from …".

### D6. Every announced sender, not only workers

The naming applies to every reply announced between sessions. A second scheme for worker sessions would need a way to tell a worker from another session, and the owner would hear two forms for the same event.

### D7. The wording in the specs

`cross-session-speech`, `peer-talk` and `task-narration` are brought to the wording the owner chose on 2026-12-18, which the skills already carry. The skill and script work for the wording is done; only the specs follow here. `voice-confirmation-across-sessions` modifies the same `peer-talk` requirement and quotes the old wording; its delta is updated when this change is applied, or this change's delta takes in its sentence about confirmation if that one is archived first.

## Risks / Trade-offs

- A tab name alone does not say which project the session is in. → The project is added on a similar name and for generic names ("main", "tests"); a distinct, specific tab name is said alone by the owner's choice.
- The list of generic words and the similarity rules can miss a case ("pole bending" and "bending poles"). → The lists are in one place in `voice-teleport.py` and are extended when the owner hears a miss.
- A topic can be odd ("Opsx:explore mode" leaves "explore"). → It is used only for unnamed tabs; naming the tab gives a better name.
- A sender's spoken name changes when a session with the same tab name starts or ends. → Rare, and the longer form contains the shorter.
- A tab name that is stale (the tab was named for an earlier task) gives a wrong name. → The owner or the supervisor renames the tab.
- Reading a file in another repository couples the two. → It is optional and already named in the voice-mode skill; `ADJUTANT_PROJECTS_FILE` moves it.
- Sessions that are already running keep the old skill text until they reload it.

## Migration Plan

Add the command, change the skills, reinstall them. Nothing is stored. To go back, restore the skill text; the command may stay unused.

### D8. Decided by the owner on the open questions (2026-12-18, relayed by the terran-command-center session)

- **The turn notification will also use the tab's short name, in a later change.** It is decided follow-up work and not part of this one: `notification-source` is untouched here.
- **More projects get short spoken names.** The terran-command-center session adds the entries to its `projects.yaml`, in the same form (folder name, then `name` and `aliases`). This change only reads that file, as D3 says.

- **"The same spoken name" is enough as the test for confusion (D2).** Superseded by D9: similar names count too.
- The short names are now listed: command center, adjutant, campus, ari lab, ari gym, anatomy, mesh and gene. The examples in this change use them; a project that is not listed (`canon`, `coordinator`) is named by its folder.

### D9. Similar names, uninformative names and unnamed tabs (2026-12-18, typed by the owner in terran-command-center, relayed by its supervisor session)

The owner's words: "when saying 'message from', say tab name, or if there are similar tabs or if tab name is not informative, say project name plus tab name or project name plus short description; short name for project is allowed."

- Similar names, not only the same ones, get the project before them (D2, case 1).
- A tab name made of generic words gets the project before it (D2, case 2).
- A tab with no name gets the project and a short description from the topic (D3), not the project alone.
- The project's short name from `projects.yaml` is used, as before.
- `voice.sh sender` stays the one place where this is decided.
- Live check: the owner heard "Message from Adjutant online, eight A." for the session `adjutant-online-8a` in a tab named "report check"; it is now "Message from report check."

## Open Questions

None.
