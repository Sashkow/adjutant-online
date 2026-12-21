## ADDED Requirements

### Requirement: Forwarded requests carry their origin
A message in which one session asks another for work SHALL begin with a header naming its origin: `voice` when it carries out a spoken request of the owner, `typed` when it carries out a typed one, `session` when the session started it itself. A session that forwards the request further SHALL copy the origin, and any confirmation, unchanged, even when it rewords the request.

#### Scenario: Spoken request forwarded
- **WHEN** the owner says "ask the radio session what failed in the last build" and the listening session forwards it
- **THEN** the message to the radio session begins with origin `voice`

#### Scenario: Chain keeps the origin
- **WHEN** session B, answering a voice-origin message from A, asks session C
- **THEN** B's message to C carries origin `voice` and A's confirmation, if any

### Requirement: The sender confirms a foreseen change before forwarding
When the listening session forwards a spoken request that it expects to change something, it SHALL first run the confirmation ritual aloud, including the abort window for an irreversible action, and SHALL send the message only after acceptance, with the owner's confirming words as the confirmed scope. A cancelled ritual SHALL send nothing.

#### Scenario: Forwarding a push
- **WHEN** the owner says "tell the radio session to push to main" and confirms with "push to main"
- **THEN** "Nuclear launch, detected." is spoken, the abort window passes, and the message is sent with confirmed "push to main"

#### Scenario: Stop in the window
- **WHEN** the owner says "wait" during the abort window of a forwarded push
- **THEN** no message is sent and the Adjutant says "Launch aborted."

### Requirement: The receiver acts only within a confirmed scope
A session handling a voice-origin message SHALL, before every action that would need the ritual if spoken to it directly, check that the confirmed scope covers that action: the same kind of action on the same target. If it does not, or there is no confirmation, the session SHALL change nothing and SHALL reply asking for confirmation, naming the action in one plain sentence. It SHALL act only after a reply carrying the owner's confirming words that cover the action. Immediately before an irreversible action it SHALL check for a spoken stop.

#### Scenario: Confirmed and covered
- **WHEN** the radio session receives "push to main" with confirmed "push to main"
- **THEN** it pushes to main with no further question

#### Scenario: Beyond the confirmed scope
- **WHEN** the confirmed scope is "push to main" and the push is rejected so that the receiver would need to force-push
- **THEN** it does not force-push and asks back for confirmation of the force-push

#### Scenario: No confirmation, the sender guessed wrong
- **WHEN** a voice-origin message asks "clean up the build folder" with no confirmation, and the receiver finds this means deleting files
- **THEN** it deletes nothing and asks back for confirmation

#### Scenario: Cancelled
- **WHEN** the reply to the receiver's question is a cancellation, or no reply comes
- **THEN** nothing is changed

#### Scenario: Stop after confirmation
- **WHEN** the owner says "stop" after confirming, before the receiver runs the push
- **THEN** the receiver does not push and reports that nothing was done

### Requirement: The listening session voices a relayed confirmation
When a reply asking for confirmation arrives at the session that holds the microphone, it SHALL voice the ritual for that action exactly as for its own work: "Nuclear missile ready.", the action, "Say the action to confirm."; a bare "yes" SHALL NOT be enough. On acceptance it SHALL say "Nuclear launch, detected.", run the abort window for an irreversible action, and reply with the owner's confirming words; otherwise it SHALL reply that the action is cancelled. A session in the middle of a chain SHALL pass the question up and the answer down without speaking.

#### Scenario: Receiver asks back
- **WHEN** the radio session asks to confirm deleting the build folder and the owner says "delete the build folder"
- **THEN** the listening session says "Nuclear launch, detected.", waits out the abort window, and replies with confirmed "delete the build folder"

#### Scenario: Bare yes to a relayed question
- **WHEN** the owner answers a relayed confirmation with "yes"
- **THEN** nothing is sent and the Adjutant says "Say what is to be done."

### Requirement: Confirmation strength follows the action
An irreversible or outward action (push, send, publish, delete outside git, migrate, kill, install) SHALL need the full ritual with the abort window. A change git can undo SHALL need only that the owner say the action, with no launch line and no window. Requests of origin `typed` or `session` SHALL need no ritual.

#### Scenario: Forwarded file edit
- **WHEN** the owner asks by voice that the radio session fix a typo in its README
- **THEN** the owner is asked to say the action, and on "fix the typo" the edit goes ahead with no launch line

#### Scenario: Typed request forwarded
- **WHEN** the owner types "ask the radio session to push" and it is forwarded
- **THEN** the message carries origin `typed` and the push needs no ritual
