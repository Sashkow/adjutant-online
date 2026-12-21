# notification-source Specification

## Purpose
Every spoken notification names its source and tells an alert from an ordinary message by its first words, so the owner knows which session or project it is about without looking.
## Requirements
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

### Requirement: The source is the quickest name that tells sessions apart
The source SHALL be, in this order of preference: the VS Code project; the name of the folder the session runs in; the terminal's name, if it is not a default name; the session's topic. When none of these is known the source SHALL be the words "another project". Finding the source SHALL NOT involve a model call.

#### Scenario: A project is open
- **WHEN** the event comes from a folder inside a VS Code project
- **THEN** the source is that project's name

#### Scenario: A session outside any open project
- **WHEN** a Claude Code session runs in a folder that no window has open
- **THEN** the source is that folder's name

#### Scenario: A session in the home folder
- **WHEN** a Claude Code session runs in the home folder and its transcript has a title
- **THEN** the source is that title

#### Scenario: A named terminal
- **WHEN** a command finishes in a terminal named "deploy watch" in a window with no project open
- **THEN** the source is "deploy watch"

#### Scenario: A default terminal name
- **WHEN** the terminal is named "bash" and nothing else is known
- **THEN** the source is "another project"

#### Scenario: Nothing is known
- **WHEN** no project, folder, terminal name or topic can be found
- **THEN** the notification says "from another project"

### Requirement: Ukrainian messages get Ukrainian opening words
A notification whose message is in Ukrainian SHALL open with "Повідомлення від проєкту <source>.", or "Повідомлення з іншого проєкту." when the source is not known, whether or not it is an alert. "Увага" at the start of the message SHALL be removed; the speaker adds "Увага!" only when the notification cuts into a reading.

#### Scenario: Ukrainian failure
- **WHEN** a Ukrainian failure message "Увага, халепа: зібрати проєкт не вдалося." comes from the project "site" and nothing is being read
- **THEN** the notification is "Повідомлення від проєкту site. Халепа: зібрати проєкт не вдалося."

#### Scenario: Ukrainian ordinary message
- **WHEN** a Ukrainian message that is not an alert comes from the project "site"
- **THEN** the notification begins "Повідомлення від проєкту site."

### Requirement: A notification gets no closing phrase about orders
The rewording of a notification SHALL NOT add "Awaiting orders.", and SHALL NOT add another stock phrase in its place. When the original message says that the owner must decide or act, the reworded notification SHALL still say so in plain words.

#### Scenario: A statement that the owner must decide
- **WHEN** a notification's text is "There are two possible designs and I need you to choose."
- **THEN** the spoken notification says that there are two possible designs and that the owner needs to choose one, and does not contain "Awaiting orders."

#### Scenario: A notification that ends with a question
- **WHEN** a notification's text ends with a question for the owner
- **THEN** the question is the last thing spoken
