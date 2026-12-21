## MODIFIED Requirements

### Requirement: A notification opens with its urgency and its source
Every spoken notification SHALL open with "Message from <source>.", failure, question or not. A failure or a question SHALL be marked urgent for the speaker (`--alert`), which decides on "Priority alert!" (see `reading-interruption`). Alert words that open the reworded message SHALL be removed. The voice test SHALL have no opening words. A warning about the machine itself is about no session or project and SHALL have no opening words; the urgent ones (the battery, critical heat) are marked urgent for the speaker like a failure.

#### Scenario: A failed task
- **WHEN** a task fails with a non-zero exit code in the project "shop-api" and nothing is being read
- **THEN** the notification begins "Message from shop api." and "Priority alert" is not said

#### Scenario: A finished Claude turn
- **WHEN** a Claude Code turn ends in the project "shop-api" and its final message is not a question
- **THEN** the notification begins "Message from shop api."

#### Scenario: A turn that ends with a question
- **WHEN** a Claude Code turn ends with a question for the owner
- **THEN** the notification begins "Message from" and the source, and is passed to the speaker as urgent

#### Scenario: The message already opens with the alert words
- **WHEN** the reworded message begins "Priority alert! The build failed."
- **THEN** the notification text is "Message from <source>. The build failed."

#### Scenario: Voice test
- **WHEN** the owner runs the voice test command
- **THEN** only the test sentence is spoken

#### Scenario: An urgent machine warning
- **WHEN** the battery falls to 5 % while it is not charging and nothing is being read
- **THEN** the notification is "Not enough energy." and names no source

#### Scenario: A calm machine warning
- **WHEN** available memory has been low for 30 seconds
- **THEN** the notification is "Insufficient Vespene gas." with no opening words

#### Scenario: No session is working
- **WHEN** no Claude Code turn is running and the battery falls to 5 %
- **THEN** "Not enough energy." is spoken at once

### Requirement: Ukrainian messages get Ukrainian opening words
A notification whose message is in Ukrainian SHALL open with "Повідомлення від проєкту <source>.", or "Повідомлення з іншого проєкту." when the source is not known, whether or not it is an alert. "Увага" at the start of the message SHALL be removed; the speaker adds "Увага!" only when the notification cuts into a reading.

#### Scenario: Ukrainian failure
- **WHEN** a Ukrainian failure message "Увага, халепа: зібрати проєкт не вдалося." comes from the project "site" and nothing is being read
- **THEN** the notification is "Повідомлення від проєкту site. Халепа: зібрати проєкт не вдалося."

#### Scenario: Ukrainian ordinary message
- **WHEN** a Ukrainian message that is not an alert comes from the project "site"
- **THEN** the notification begins "Повідомлення від проєкту site."
