# cross-session-speech Specification

## Purpose
How sessions in voice mode speak about messages exchanged with other Claude Code sessions: one voice per exchange, the arrival line with the sender, and questions for the owner kept from silence.
## Requirements
### Requirement: A session in voice mode speaks for the sessions that answer it
While a session is in interactive voice mode, that session SHALL be the only one that speaks about messages exchanged between sessions: it reports every message it receives from another session, and the notifier SHALL NOT speak the closing message of a turn that another session started in answer to it.

#### Scenario: Two sessions answer the voice session
- **WHEN** the session in voice mode asks two other sessions for a report and both reply
- **THEN** the owner hears each report once, from the session in voice mode
- **AND** neither of the two other sessions speaks a notification for the turn in which it replied

#### Scenario: A session works for the owner at the same time
- **WHEN** another session ends a turn that the owner started, while a session is in voice mode
- **THEN** its notification is spoken as usual

### Requirement: A received message is announced with the line and the sender
In voice mode, the session SHALL open its report of a message received from another session with "Message from <sender>.", where the sender is named as the requirement "The sender is named by its tab" says. The announcement SHALL be spoken in one line with the first sentence of the report, never as a line of its own. When the session asked several sessions at once, or the exchange had several rounds, the report SHALL open with "I'm picking up a high number of transmissions from <sender>." in its place, with the com-link blip before it.

#### Scenario: A reply arrives
- **WHEN** a reply from the session "ari-anatomy-e8", in a tab named "pole bending", reaches the session in voice mode
- **THEN** the owner hears "Message from pole bending." and the report, with no pause between them

#### Scenario: Two replies arrive together
- **WHEN** replies from two sessions arrive before either was reported
- **THEN** the owner hears one report that opens with "I'm picking up a high number of transmissions from", both senders, and then what each said

### Requirement: A question for the owner is never lost to silence
A session whose notification is withheld SHALL pass on any question that only the owner can answer to the session in voice mode, which SHALL speak it as an urgent line (`say.js --priority --alert`) with no alert words of its own: "Priority alert!" is heard only if it cuts into a reading in progress.

#### Scenario: A silent session needs a decision
- **WHEN** a session answers the voice session and its turn ends with a question for the owner
- **THEN** the question is part of its reply
- **AND** the session in voice mode speaks it as an urgent line from that session

#### Scenario: The question arrives during a reading
- **WHEN** the session in voice mode speaks such a question while a spell reading is in progress
- **THEN** the reading is cut and the question opens with "Priority alert!"

### Requirement: The sender is named by its tab
The spoken name of a sending session SHALL be the name of its terminal tab made speakable, at most its first four words, when the tab's name is not a default name ("claude", a shell's name, "-", a "Task - …" name or empty). No other hint SHALL be kept for a session, and the session's topic SHALL be used only for a tab with a default name. The naming SHALL apply to every sender announced between sessions. Finding the name SHALL NOT involve a model call or stored state.

#### Scenario: A tab with a name
- **WHEN** the sender is in `ari-repos-as-buildings`, in a tab named "game owner", and no other running session has the same or a similar spoken name
- **THEN** it is named "game owner"

#### Scenario: The session's own name is not used
- **WHEN** the sender's session name is "adjutant-online-8a" and its tab is named "report check"
- **THEN** it is named "report check", not "Adjutant online, eight A"

### Requirement: The project is said to tell senders apart and before a name that says too little
The sender SHALL be named by its project's name, a comma, and the tab name when the tab name is the same as, or similar to, the spoken name of another running session, or when every word of the tab name is a generic word. Two names SHALL count as similar when, after capitals and punctuation are ignored, a plural "s" is dropped from words of four letters or more, and words of three letters or fewer are dropped (unless none would remain), they are equal or differ in one letter. The generic words SHALL include test, tests, fix, fixes, check, checks, apply, explore, new, tab, main, work, task, tasks, run, debug, review, propose, archive, temp, misc, scratch, wip, todo, dev, build and session. The project's name SHALL be the short spoken name listed for the project's folder in the projects file (`ADJUTANT_PROJECTS_FILE`, by default `projects.yaml` of terran-command-center), else the folder's name made speakable; a missing projects file SHALL NOT be an error. The project's words SHALL NOT be said twice: where the tab name contains them, they SHALL be removed from it.

#### Scenario: The same tab name in two projects
- **WHEN** tabs named "pole bending" run sessions in `ari-anatomy` and in `ari-gym`
- **THEN** they are named "anatomy, pole bending" and "ari gym, pole bending"

#### Scenario: Similar tab names
- **WHEN** a tab named "name check" runs a session in `ari-gym` and a tab named "name checks" runs one in `ari-anatomy`
- **THEN** they are named "ari gym, name check" and "anatomy, name checks"

#### Scenario: Different tab names
- **WHEN** tabs named "report check" and "outcome lines" run sessions in `adjutant-online`, and no other session has a similar name
- **THEN** they are named "report check" and "outcome lines"

#### Scenario: A tab name that says too little
- **WHEN** the sender is in `ari-gym`, in a tab named "tests"
- **THEN** it is named "ari gym, tests"

#### Scenario: A tab name with a trailing colon
- **WHEN** the sender is in `adjutant-online`, in a tab named "apply:"
- **THEN** it is named "adjutant, apply"

#### Scenario: A project with a short name
- **WHEN** a tab named "plots" in `integrative-gene-expression-analysis`, which the projects file names "gene", must be told apart from another tab named "plots"
- **THEN** it is named "gene, plots"

#### Scenario: The tab name repeats the project
- **WHEN** a tab named "ari anatomy poles" in `ari-anatomy` must be told apart from another session
- **THEN** it is named "anatomy, poles"

### Requirement: A session whose tab has no name is named by its project and what it does
A sending session whose tab has a default name SHALL be named by its project's name, a comma, and a short description taken from the session's topic: the topic made speakable, without filler words (openspec, opsx, claude, session, sessions, task, tasks, mode, the, a, an) and without the project's words, at most four words. When the topic is empty, is only the automatic session name, or leaves no words, the session SHALL be named by its project alone. The two characters that end an automatic session name SHALL be added, said one by one, only when two running sessions would otherwise have the same or a similar spoken name.

#### Scenario: A default tab with a topic
- **WHEN** the sender is in `terran-command-center`, in a tab named "claude", with the topic "comm-and-scv-tabs OpenSpec tasks"
- **THEN** it is named "command center, comm and scv tabs"

#### Scenario: A default tab without a topic
- **WHEN** the sender is "ari-3d-mesh-2a", in a tab named "claude", with no topic, and it is the only such session in `ari-3d-mesh`
- **THEN** it is named "mesh", the short name the projects file gives that folder, and "two A" is not said

#### Scenario: Two unnamed tabs in one project without topics
- **WHEN** "ari-anatomy-6b" and "ari-anatomy-9c" are both running in tabs with default names and no topics
- **THEN** they are named "anatomy, six B" and "anatomy, nine C"

#### Scenario: A named tab beside an unnamed one
- **WHEN** `ari-anatomy` has one session in a tab named "pole bending" and one in a tab with a default name and no topic
- **THEN** they are named "pole bending" and "anatomy"

### Requirement: A command gives the spoken sender
`voice.sh sender <from>` SHALL print the spoken name of the session with that address or name on one line and exit with status 0. For a sender it cannot find, it SHALL print the given name made speakable and exit with status 0. Given two senders it SHALL print both joined by "and"; given three or more it SHALL print the number and the word "sessions". The session that announces a message SHALL use this output unchanged.

#### Scenario: By address
- **WHEN** `voice.sh sender uds:/run/user/1000/cc-socks/1638690.sock` is run and that process is the session in a tab named "comm"
- **THEN** it prints "comm"

#### Scenario: An unknown sender
- **WHEN** the name given matches no running session
- **THEN** the name itself is printed, made speakable, and the exit status is 0

#### Scenario: Two senders
- **WHEN** the senders are in tabs "master plan" and "minimal game"
- **THEN** it prints "master plan and minimal game"

#### Scenario: Four senders
- **WHEN** four sessions are given
- **THEN** it prints "four sessions"

