# machine-warnings Specification

## Purpose
TBD - created by archiving change turn-outcome-lines. Update Purpose after archive.

## Requirements
### Requirement: The machine's state is reported with her lines
While the extension is active on Linux, the state of the computer SHALL be watched, and each condition SHALL be reported with its line: "Not enough minerals." for overloaded processors, "Insufficient Vespene gas." for low memory, "Not enough energy." for a battery at 5 % or lower that is not charging, "Additional supply depots required." for a disk with less than 1 GB free, and the two heat lines specified below. A reading that the system does not offer SHALL never raise its line.

#### Scenario: Processors overloaded
- **WHEN** for a minute, half of the time or more, some work has been waiting for a processor
- **THEN** "Not enough minerals." is spoken

#### Scenario: Memory low
- **WHEN** available memory has been below 8 % of the total for 30 seconds
- **THEN** "Insufficient Vespene gas." is spoken

#### Scenario: Battery nearly empty
- **WHEN** the battery reads 5 % and is discharging
- **THEN** "Not enough energy." is spoken

#### Scenario: Battery low but charging
- **WHEN** the battery reads 4 % and is charging
- **THEN** nothing is spoken about the battery

#### Scenario: A machine without a battery
- **WHEN** the system has no battery
- **THEN** "Not enough energy." is never spoken and the other lines work as usual

#### Scenario: Disk nearly full
- **WHEN** the home folder's filesystem has had less than 1 GB free for 30 seconds
- **THEN** "Additional supply depots required." is spoken, with no opening words and no source

#### Scenario: Disk with room
- **WHEN** every watched filesystem has 5 GB free
- **THEN** nothing is spoken about the disk

#### Scenario: Switched off
- **WHEN** the owner has switched machine warnings off
- **THEN** none of the machine lines is spoken by the watcher

### Requirement: A machine line is spoken as written
Watching the machine SHALL NOT involve a model call, and a machine line SHALL be spoken exactly as written, without rewording.

#### Scenario: The words are not reworded
- **WHEN** low memory is reported
- **THEN** the words spoken are exactly "Insufficient Vespene gas." and no model was called to choose or reword them

### Requirement: A brief spike is not reported
A condition SHALL be reported only after it has held without a break for its time: 60 seconds for the processors, 30 seconds for memory and for the disk, 10 seconds for critical heat; the time for the lower heat line is set together with its figure. The battery SHALL be reported on one reading.

#### Scenario: A short burst of work
- **WHEN** the processors are overloaded for 20 seconds and then are not
- **THEN** "Not enough minerals." is not spoken

#### Scenario: One hot reading
- **WHEN** one temperature reading is above the critical threshold and the next one is not
- **THEN** "Heat level critical: shutdown imminent." is not spoken

### Requirement: The lower heat figure is set from a measurement
The figure at which "Heat exceeding recommended level." begins SHALL NOT have a built-in default. It SHALL be set, with the time it must last, only after the processor's temperature has been measured during a real heavy build and an ordinary working day on the owner's machine. While no figure is set, the line SHALL NOT be spoken. A figure that is not below the threshold of the critical line SHALL be refused.

#### Scenario: No figure yet
- **WHEN** no figure has been set and the processor stays at 97 °C for ten minutes
- **THEN** "Heat exceeding recommended level." is not spoken

#### Scenario: A figure from the measurement
- **WHEN** the measurement showed heavy builds reaching 93 °C and the owner sets the figure to 96 °C for one minute
- **THEN** the line is spoken when the processor stays at 96 °C or above for a minute

#### Scenario: A figure above the critical threshold
- **WHEN** the figure is set to 108 °C and the critical line's threshold is 105 °C
- **THEN** the figure is refused and the line stays silent

### Requirement: The critical heat line is kept for an expected shutdown
"Heat level critical: shutdown imminent." SHALL be spoken only when a temperature is within 5 °C of the critical point at which the system's firmware switches the machine off. Its threshold SHALL be above the figure of "Heat exceeding recommended level.". A processor at its recommended maximum, where it slows itself down, SHALL NOT raise the critical line. While critical heat lasts, the lower line SHALL NOT be spoken.

#### Scenario: Hot under a heavy build
- **WHEN** the processor stays at 100 °C, its recommended maximum, for ten minutes and its critical point is 110 °C
- **THEN** "Heat level critical: shutdown imminent." is not spoken

#### Scenario: Near the shutdown point
- **WHEN** the processor's thermal zone stays at 106 °C for 10 seconds and its critical point is 110 °C
- **THEN** "Heat level critical: shutdown imminent." is spoken

#### Scenario: Critical after the lower warning
- **WHEN** the lower heat line was spoken and the temperature then reaches the critical threshold
- **THEN** the critical line is spoken, and the lower line is not repeated while critical heat lasts

### Requirement: A line is spoken once while its condition lasts
A line SHALL be spoken once when its condition has held for its time, and SHALL NOT be spoken again until the condition has cleared and has held again. A condition has cleared when its reading has stayed on the safe side of a second, safer figure for two minutes; for the battery, when it is charging or at 10 % or higher.

#### Scenario: A condition that stays
- **WHEN** memory stays low for twenty minutes
- **THEN** "Insufficient Vespene gas." is spoken once

#### Scenario: A reading that hovers at the threshold
- **WHEN** the lower heat figure is set to 96 °C and the processor's temperature moves between 95 °C and 97 °C for ten minutes
- **THEN** "Heat exceeding recommended level." is spoken once

#### Scenario: The battery keeps falling
- **WHEN** "Not enough energy." was spoken at 5 % and the battery falls to 2 % without being charged
- **THEN** the line is not spoken again

### Requirement: The same line is not repeated soon
After a line is spoken, the same line SHALL NOT be spoken again within 30 minutes, or within 5 minutes for critical heat, even when its condition has cleared and returned. The battery line has no such minimum.

#### Scenario: Cleared and back soon
- **WHEN** the processors were overloaded, cleared, and are overloaded again ten minutes after the line was spoken
- **THEN** the line is not spoken the second time

#### Scenario: Cleared and back later
- **WHEN** the processors are overloaded again forty minutes after the line was spoken, having cleared in between
- **THEN** "Not enough minerals." is spoken again

### Requirement: The state belongs to the machine
What has been spoken and what is pending SHALL belong to the machine, not to a session or a window: with several windows and sessions open, a line is spoken once, and reloading a window SHALL NOT speak it again.

#### Scenario: Three windows open
- **WHEN** three VS Code windows are open and the battery falls to 5 %
- **THEN** "Not enough energy." is spoken once

#### Scenario: A window is reloaded
- **WHEN** the window that watches is reloaded while memory is still low and the line has been spoken
- **THEN** the line is not spoken again

### Requirement: A machine warning does not wait for a turn
A machine warning SHALL be spoken when its condition has held for its time, whether or not any turn ends, and SHALL NOT be made part of an end-of-turn notification. No machine line SHALL be held back or silenced because the owner is in a call.

#### Scenario: No session is working
- **WHEN** no Claude Code turn is running and the battery falls to 5 %
- **THEN** "Not enough energy." is spoken at once

### Requirement: The two urgent machine lines interrupt
"Heat level critical: shutdown imminent." and "Not enough energy." SHALL be spoken as urgent lines (`--priority --alert`), which interrupt a reading in progress and are then opened with "Priority alert!" by the speaker; critical heat SHALL be spoken before anything else that is waiting. The other machine lines SHALL wait for the voice to be free.

#### Scenario: Critical heat during a reading
- **WHEN** a long reading is being spoken and critical heat has held for 10 seconds
- **THEN** the reading is interrupted and "Priority alert! Heat level critical: shutdown imminent." is spoken

#### Scenario: Critical heat with notifications waiting
- **WHEN** two end-of-turn notifications are waiting to be spoken and critical heat has held for 10 seconds
- **THEN** the critical line is spoken before them

#### Scenario: Overloaded processors during a reading
- **WHEN** a reading is being spoken and the processors have been overloaded for a minute
- **THEN** "Not enough minerals." is spoken after the reading, not over it

### Requirement: The fixed lines have the pronunciation the owner approved
"Research complete.", "Upgrade complete.", "Not enough energy." and "Not enough minerals." SHALL be spoken with the pronunciation the owner approved by ear: "research" stressed on its first syllable; "upgrade" with a clear "p" and the stress on "up" only; "energy" and "minerals" stressed on the second syllable, with the vowel of "urgent".

#### Scenario: A machine warning
- **WHEN** the watcher speaks "Not enough minerals."
- **THEN** "minerals" is heard with the stress on its second syllable

#### Scenario: An outcome line inside a notification
- **WHEN** the notification is "Message from shop api. Upgrade complete." and a sentence
- **THEN** "Upgrade complete." is heard with a clear "p" and the stress on "up", and the rest is spoken as usual

### Requirement: The approved pronunciation is kept in one place
The pronunciation SHALL be kept in one place in the speaker, as phonemes for the whole line, and SHALL apply wherever the line is spoken as a sentence of its own, whoever sends it; a caller SHALL write the plain words. It SHALL NOT change how the same words are said inside another sentence.

#### Scenario: The same line from a skill
- **WHEN** a narrated task sends the plain words "Research complete." as a line of its own
- **THEN** it is heard with the stress on the first syllable

#### Scenario: The word inside another sentence
- **WHEN** a sentence says "The upgrade of the parser needs more energy."
- **THEN** its words are pronounced as they were before this change

### Requirement: No line is built from the owner's recordings
No line SHALL be shaped to, or built from, the owner's recordings of it, and no prepared recording SHALL stand in for the four lines with an approved pronunciation.

#### Scenario: No prepared recording for these lines
- **WHEN** "Not enough energy." is spoken after "Priority alert!" because it cut into a reading
- **THEN** it is rendered by the voice with the approved pronunciation, not played from a recording

### Requirement: The critical heat line is written with a colon
The critical heat line SHALL be written "Heat level critical: shutdown imminent.", with a colon, and SHALL be spoken as one line.

#### Scenario: The critical heat line
- **WHEN** critical heat is reported
- **THEN** the words are "Heat level critical: shutdown imminent." and they are heard as one line

### Requirement: Each machine line has one meaning
The style guide, the spell card and the clear-speech skill SHALL list the machine lines with the meanings above, and rewording, narration, readings and voice mode SHALL NOT use any of them for another meaning. "Not enough minerals." SHALL NOT stand in for credits, tokens, money or quota, and "Insufficient Vespene gas." SHALL NOT stand in for a rate limit, power or the battery; such a shortage SHALL be said with the real thing named, and credits, quota and rate limits SHALL have no game line.

#### Scenario: Out of credits
- **WHEN** the sentence to be reworded is "We are out of API credits."
- **THEN** the reworded sentence names the credits and does not say "Not enough minerals."

#### Scenario: A rate limit
- **WHEN** a notification says that the rate limit is reached
- **THEN** the spoken notification does not say "Insufficient Vespene gas."

#### Scenario: A narrated build starved of processor time
- **WHEN** a narrated task reports that the build is slow because the processors are overloaded
- **THEN** the narration may say "Not enough minerals."
