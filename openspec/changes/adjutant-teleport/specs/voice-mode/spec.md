## MODIFIED Requirements

### Requirement: Voice mode is switched on and off by command
The command `/adjutant-online` SHALL start listening to the microphone, and listening SHALL continue with no silence timeout until it is switched off. The command `/adjutant-offline`, a typed "stop", and the spoken phrase "Adjutant offline" SHALL each switch it off. Switching on and off SHALL each be confirmed with one short spoken line. When another session switches voice mode on, the session that had it SHALL leave voice mode quietly and SHALL NOT report the listener as stopped.

#### Scenario: Long silence
- **WHEN** voice mode is on and nobody speaks for ten minutes
- **THEN** the next spoken phrase is still heard and answered

#### Scenario: Switched off by command
- **WHEN** the owner types `/adjutant-offline`
- **THEN** the microphone is no longer recorded and a later spoken phrase gets no answer

#### Scenario: Switched off by voice
- **WHEN** the owner says "Adjutant offline"
- **THEN** listening ends and one spoken line confirms it

#### Scenario: Switched off from another session
- **WHEN** voice mode was started in one session and `/adjutant-offline` is typed in another
- **THEN** listening ends

#### Scenario: Switched on twice
- **WHEN** `/adjutant-online` is typed in a second session while the first still listens
- **THEN** the second session listens, the first no longer receives phrases, and the first says and shows nothing about a stopped listener

### Requirement: Risky spoken requests are confirmed aloud
Before a spoken request changes the codebase or does something that cannot be undone, the Adjutant SHALL say "Nuclear missile ready.", repeat what the request was understood to be, and ask for confirmation. The request SHALL go ahead only if the owner's reply repeats at least part of the action; a bare "yes" SHALL NOT be enough. On acceptance the Adjutant SHALL say "Nuclear launch, detected.", and both nuclear lines SHALL be spoken with the melody of the Adjutant's delivery in StarCraft: in the launch line the pitch rises through "launch", is highest on the first syllable of "detected" and steps down to the end. Moving voice mode to another session SHALL NOT be treated as a risky request.

#### Scenario: Confirmation that repeats the action
- **WHEN** the Adjutant asks to confirm deleting the build folder and the owner says "yes, delete the build folder"
- **THEN** "Nuclear launch, detected." is spoken and the folder is deleted

#### Scenario: The launch line's melody
- **WHEN** "Nuclear launch, detected." is spoken
- **THEN** the pitch at the end of "launch" is higher than on "nuclear", and the last syllable of "detected" is the lowest of the line

#### Scenario: A bare yes
- **WHEN** the owner answers only "yes"
- **THEN** nothing is changed and the Adjutant asks the owner to say what is to be done

#### Scenario: A refusal
- **WHEN** the owner answers "no" or something unrelated to the action
- **THEN** nothing is changed and the Adjutant says the action is cancelled

#### Scenario: A question that changes nothing
- **WHEN** the owner asks what the last commit was
- **THEN** it is answered with no confirmation

#### Scenario: Moving the voice
- **WHEN** the owner says "Patch me through to the radio session."
- **THEN** the move starts with no confirmation
