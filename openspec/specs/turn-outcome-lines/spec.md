# turn-outcome-lines Specification

## Purpose
TBD - created by archiving change turn-outcome-lines. Update Purpose after archive.

## Requirements
### Requirement: A finished turn is announced with its outcome line
The notification for a finished Claude Code turn SHALL carry one outcome line when the turn is judged to be one of these: "Research complete." for an analysis, a report or a plan; "Upgrade complete." for a completed code change; "Your forces are under attack." for new work that is failing; "Your base is under attack." for behaviour that worked before and is now broken. A turn judged to be none of these SHALL carry no outcome line.

#### Scenario: A report
- **WHEN** a turn in the project "shop-api" ends with an analysis of why the parser drops a token
- **THEN** the notification is "Message from shop api. Research complete." followed by the reworded sentence

#### Scenario: A finished code change
- **WHEN** a turn ends with "Implemented the fix and the tests pass."
- **THEN** the notification carries "Upgrade complete." after the opening words

#### Scenario: New work still failing
- **WHEN** a turn ends with "The new test is still failing."
- **THEN** the notification carries "Your forces are under attack."

#### Scenario: A regression
- **WHEN** a turn ends with "Twelve tests that passed before this change now fail."
- **THEN** the notification carries "Your base is under attack."

#### Scenario: A turn that only reports progress
- **WHEN** a turn ends with "I am checking the failing tests now."
- **THEN** no outcome line is spoken

### Requirement: The outcome line stands before the ordinary sentence
The outcome line SHALL be spoken after the opening words and before the ordinary sentence, and the ordinary sentence SHALL always be spoken after it, however short the turn's result.

#### Scenario: Line, then sentence
- **WHEN** an announced turn in the project "shop-api" is judged a finished code change
- **THEN** "Message from shop api." is followed by "Upgrade complete." and then by the reworded sentence

#### Scenario: A short result
- **WHEN** an announced turn judged a report has a result of one short sentence
- **THEN** the reworded sentence is still spoken after "Research complete."

### Requirement: An unsure or missing judgement leaves the ordinary notification
A turn SHALL be judged by one model call whose reply is one word naming a class or "none". No outcome line SHALL be spoken when the judging is switched off, the call fails or runs out of time, the reply is "none", or the reply is anything other than a known class word. The notification SHALL then be exactly the one spoken without this feature, and the failure SHALL NOT be spoken or shown as a warning. The judging SHALL NOT delay the notification beyond the rewording call.

#### Scenario: The judging call fails
- **WHEN** the Claude Code program cannot be started for the judging call
- **THEN** the notification is "Message from <source>." and the reworded sentence, with no outcome line

#### Scenario: An unknown reply
- **WHEN** the judging call replies with a sentence instead of one class word
- **THEN** no outcome line is spoken

#### Scenario: Switched off
- **WHEN** the owner has switched outcome lines off
- **THEN** no judging call is made and no outcome line is spoken

#### Scenario: A turn that ends with a question
- **WHEN** a turn ends with a question for the owner and is judged a report
- **THEN** "Research complete." is not spoken and the notification is an urgent line with the question

### Requirement: The trouble lines stay rare
"Your forces are under attack." and "Your base is under attack." SHALL be spoken only when the final message itself states a failure. "Your base is under attack." SHALL be spoken only when the message says that something which worked before now does not; a failure of newly written work SHALL take "Your forces are under attack.".

#### Scenario: The judge says trouble but the message states none
- **WHEN** the judging call replies with the regression class and the final message contains no statement of a failure
- **THEN** no outcome line is spoken

### Requirement: A trouble line is an alert and is not said twice in a row
A notification with a trouble line SHALL be an urgent line (`--alert`): "Priority alert!" is added only if it cuts into a reading. The same trouble line SHALL NOT be spoken for one session on two announced turns in a row; the second turn is announced as an urgent line without it.

#### Scenario: The same trouble twice in a row
- **WHEN** two announced turns of one session in a row are both judged as new work failing
- **THEN** the first carries "Your forces are under attack." and the second is an urgent "Message from <source>." without it

#### Scenario: Trouble after a calm turn
- **WHEN** a session's turn is judged a finished code change and its next turn is judged as new work failing
- **THEN** the next turn carries "Your forces are under attack."

#### Scenario: A trouble line is an alert
- **WHEN** a turn in the project "shop-api" is judged a regression
- **THEN** the notification begins "Message from shop api. Your base is under attack." and is an urgent line

### Requirement: A nearly full context is announced once per session
When the last usage record of a session's transcript shows that the context holds at least 50 % of the session's window, "Additional supply depots required." SHALL be spoken, once for that session. Finding this SHALL NOT involve a model call.

#### Scenario: The threshold is passed
- **WHEN** a turn ends in the project "shop-api" and the transcript's last usage record adds up to 51 % of the window
- **THEN** "Additional supply depots required." is spoken with the source "shop api"

#### Scenario: Below the threshold
- **WHEN** a turn ends and the last usage record adds up to 45 % of the window
- **THEN** nothing is spoken about the context

#### Scenario: Only once
- **WHEN** the next turn of the same session ends at 60 % of the window
- **THEN** the line is not spoken again

#### Scenario: No usage record
- **WHEN** the transcript cannot be read or holds no usage record
- **THEN** nothing is spoken about the context

### Requirement: The context is measured against the session's real window
The window SHALL be the session's real one, read for each session; when it cannot be found, 400,000 tokens SHALL be assumed.

#### Scenario: Two sessions with different windows
- **WHEN** one session has a window of 200,000 tokens and another of 1,000,000, and each holds 150,000 tokens
- **THEN** the line is spoken for the first and not for the second

#### Scenario: The window cannot be found
- **WHEN** a session's window cannot be read and its last usage record adds up to 210,000 tokens
- **THEN** the line is spoken, because 210,000 is more than half of the assumed 400,000

### Requirement: The context warning does not depend on the turn's length
The context line SHALL be spoken whatever the length of the turn. When the turn is one that is not announced because another session started it or because it started a reading, the line SHALL wait for the session's next turn.

#### Scenario: A short turn
- **WHEN** the threshold is passed by a turn shorter than the minimum length for announcing
- **THEN** the line is spoken as a notification of its own

#### Scenario: Together with an announced turn
- **WHEN** the threshold is passed by a turn that is also announced
- **THEN** the line is the last sentence of that turn's notification

#### Scenario: A turn started by another session
- **WHEN** the threshold is passed by a turn that another session started
- **THEN** the line is not spoken then, and is spoken when the session's next turn ends

### Requirement: Ukrainian turns take no game line
A turn whose final message is in Ukrainian SHALL be announced without an outcome line. Its context warning SHALL be a plain Ukrainian sentence.

#### Scenario: A Ukrainian report
- **WHEN** a turn ends with a Ukrainian analysis
- **THEN** the notification is the Ukrainian opening and the sentence, with no English line

#### Scenario: A Ukrainian session near its limit
- **WHEN** the threshold is passed in a session whose final message is Ukrainian
- **THEN** a Ukrainian sentence says that the session's context is half full

### Requirement: Each of the five lines has one meaning
The style guide and the spell card SHALL list the five lines with the meanings above, and narration, readings and voice mode SHALL NOT use any of them for another meaning.

#### Scenario: A finished step that is not a code change
- **WHEN** a narrated task finishes a step that downloaded a file
- **THEN** the narration does not say "Upgrade complete." or "Research complete."

### Requirement: The supply depots line has two meanings only
"Additional supply depots required." SHALL have two meanings only: a session's context is half full, and a disk has less than 1 GB free (see machine-warnings). It SHALL NOT stand in for memory running short, and rewording SHALL NOT put it in place of a sentence that names a disk.

#### Scenario: A disk that is nearly full
- **WHEN** the sentence to be reworded is "The disk is almost full, so the build needs more space."
- **THEN** the reworded sentence names the disk space and the build, and does not say "Additional supply depots required."

### Requirement: The three older lines keep their meanings
"Nuclear missile ready.", "Nuclear launch, detected." and "Unacceptable landing zone." SHALL keep their present meanings and SHALL NOT be used as outcome lines.

#### Scenario: A turn that pushed a release
- **WHEN** a turn ends with "Pushed the branch and opened the pull request."
- **THEN** the notification does not contain "Nuclear missile ready."

#### Scenario: A turn that could not proceed
- **WHEN** a turn ends with "The request was refused: the rate limit is reached."
- **THEN** the notification does not contain "Unacceptable landing zone."
