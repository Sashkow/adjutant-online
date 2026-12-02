# speakable-paths Specification

## Purpose
How file paths in spoken English text are turned into a short phrase in the Adjutant's location manner: the file name split into words, kind words for extensions, the folder and one larger place, relative places from "our position", and the two layers that do it (the clear-speech rewording rule and a deterministic backstop before synthesis).

## Requirements
### Requirement: A path is spoken as a phrase, not as characters
Before English text is synthesised, the system SHALL replace every file path in it with a spoken phrase in the Adjutant's location manner: the kind of file with no article, then the file name, then "located in", then the file's folder and one larger place, as in `<Kind> <name>, located in the <folder> folder of <larger place>`. The system SHALL NOT pass slashes, dots or extensions of a path to the phonemizer. Middle folders between the larger place and the file's own folder SHALL be dropped.

#### Scenario: The notification that started this change
- **WHEN** the text "See /usr/share/backgrounds/MirrorbyUdayNakade.jpg." is spoken
- **THEN** the voice is given "See Picture file Mirror by Uday Nakade, located in the backgrounds folder of the system shared files."

#### Scenario: A folder where a place is expected
- **WHEN** the text "The lake photo is at /usr/share/backgrounds/" is spoken
- **THEN** the voice is given "The lake photo is at Backgrounds folder, located in the system shared files"

#### Scenario: Sentence punctuation after a path
- **WHEN** a path is followed directly by a full stop, comma or closing bracket
- **THEN** that punctuation is kept after the phrase and is not treated as part of the extension

#### Scenario: Line numbers
- **WHEN** a path ends with a line reference such as `/home/shivers/thoughtbubble/adjutant-online/src/tts/text.ts:52`
- **THEN** the line reference is dropped from the spoken phrase

### Requirement: A file at a project's top level uses the root form
When an absolute path's folder is the root of a known project that is not the speaking session's working folder, the system SHALL say it as `<Kind> <name>, located in <project> root`.

#### Scenario: Absolute path to a root file
- **WHEN** the known project "Adjutant Online" has its root at `/home/shivers/thoughtbubble/adjutant-online`, the speaker has no working folder, and the text contains `/home/shivers/thoughtbubble/adjutant-online/package.json`
- **THEN** the voice is given "Package settings file, located in Adjutant Online root"

### Requirement: Relative paths are said relative to our position
When the working folder of the speaking or notifying session is known, the system SHALL say a relative path with the Adjutant's relative place words, with that folder as "our position": "at this location" for a file in the working folder; "directly below our position" for one level down; "beneath this area" for two or more levels down; "the adjacent <x> folder" for a sibling folder; "just outside our position" for the parent folder. It SHALL say an absolute path inside the working folder's project, but not below the working folder, as "within our defensive perimeter". When the working folder is unknown, a relative path SHALL be said with its folder alone.

#### Scenario: In the working folder
- **WHEN** a notification from a session working in `/home/shivers/thoughtbubble/adjutant-online` contains `README.md` or `./README.md`
- **THEN** the voice is given "Read-me file, located at this location"

#### Scenario: One level down
- **WHEN** the same notification contains `scripts/voice.sh`
- **THEN** the voice is given "Shell script voice, located in the scripts folder, directly below our position"

#### Scenario: Two levels down
- **WHEN** the same notification contains `src/tts/text.ts`
- **THEN** the voice is given "TypeScript file text, located in the tts folder, beneath this area"

#### Scenario: A sibling folder
- **WHEN** a session working in `/home/shivers/thoughtbubble/adjutant-online/src` mentions `../docs/notes.md`
- **THEN** the voice is given "Markdown document notes, located in the adjacent docs folder"

#### Scenario: Elsewhere in the same project
- **WHEN** a session working in `/home/shivers/thoughtbubble/adjutant-online/src` mentions `/home/shivers/thoughtbubble/adjutant-online/vscode-extension/rephrase.js`
- **THEN** the voice is given "JavaScript file rephrase, located in the vscode extension folder, within our defensive perimeter"

#### Scenario: No working folder
- **WHEN** the browser page speaks `src/tts/text.ts`
- **THEN** the voice is given "TypeScript file text, located in the tts folder"

### Requirement: The larger place for an absolute path comes from context
For an absolute path outside the working folder's project, the system SHALL choose the larger place by the first rule that matches: a known project that contains the path, a fixed table of system folders, the home folder, and otherwise the name of the folder above the file's folder.

#### Scenario: Well-known system folder
- **WHEN** the text contains `/etc/ssh/sshd_config`
- **THEN** the larger place is "the system settings"

#### Scenario: Home folder
- **WHEN** the text contains `~/.cache/adjutant-voice/last-reading.txt`
- **THEN** the voice is given "Text file last reading, located in the adjutant voice folder of your cache folder"

#### Scenario: File directly in the larger place
- **WHEN** the text contains `~/notes.md`
- **THEN** the voice is given "Markdown document notes, located in your home folder"

#### Scenario: No context at all
- **WHEN** the browser page speaks `/srv/data/photos/beach.png`
- **THEN** the voice is given "Picture file beach, located in the photos folder of the data folder"

### Requirement: File names are split into words
The system SHALL split file and folder names into words at separators (`-`, `_`, `.`), at digit and letter boundaries, and at case changes. It SHALL split a glued lower-case run of seven or more letters that is not itself a known word into known words, but only when every part is a known word. Names that cannot be split this way SHALL be kept whole.

#### Scenario: Camel case and a glued word
- **WHEN** the name is `MirrorbyUdayNakade`
- **THEN** it is spoken as "Mirror by Uday Nakade"

#### Scenario: Separators
- **WHEN** the name is `voice_listen_test` or `adjutant-online`
- **THEN** it is spoken as "voice listen test" or "adjutant online"

#### Scenario: A name that is not made of known words
- **WHEN** the name is `Nakade` or `xq7zt`
- **THEN** it is kept as one word, and the digits in `xq7zt` are split off

### Requirement: Extensions become kind words
The system SHALL say a known extension as a kind word from a fixed table placed before the name with no article ("Picture file", "Sound recording", "TypeScript file", "Markdown document" and so on). It SHALL say well-known exact file names by their role alone ("Package settings file", "Read-me file", "Licence file"). It SHALL say an unknown extension as its letters followed by "file".

#### Scenario: Known extension
- **WHEN** the file is `alert.wav`
- **THEN** it is spoken as "Sound recording alert"

#### Scenario: Unknown extension
- **WHEN** the file is `deploy.tf` and tf is not in the table
- **THEN** it is spoken as "T F file deploy"

### Requirement: Ordinary slashes are left alone
The system SHALL NOT treat a token as a path unless it starts with `/`, `~/`, `./` or `../`, or contains a `/` and ends in a known extension, or is a bare name with a known extension. Tokens that are not paths SHALL be passed on unchanged by the path step, so that the number and time steps can read them.

#### Scenario: Fractions, dates and word pairs
- **WHEN** the text contains "1/2", "11/29" or "read/write"
- **THEN** the path step leaves those tokens unchanged, and "read/write" reaches the voice unchanged

### Requirement: The rewording rules handle paths first
The clear-speech rules SHALL include a path repair that produces the same shapes and relative place words, fits the phrase to the grammar and meaning of its sentence (the fixed shape is a starting point, not a template: the model drops what the sentence already says and may rewrite the clause around the path), uses the message's context to name the larger place or to drop it when the message already makes it obvious, says "detected" instead of "located" when the sentence reports something found in the file, and is applied to every path regardless of the three-repair limit. A rewording that grew only because of this repair SHALL still be accepted by the notification speaker.

#### Scenario: Rewording a notification with a path
- **WHEN** rewording is on and a notification contains `/usr/share/backgrounds/MirrorbyUdayNakade.jpg`
- **THEN** the reworded text contains no slash and names the file as "Picture file Mirror by Uday Nakade"

#### Scenario: Something found in a file
- **WHEN** rewording is on and a notification says "Merge conflict in src/tts/text.ts" from a session working in the project root
- **THEN** the reworded text uses "detected", for example "Merge conflict detected in TypeScript file text, beneath this area."

#### Scenario: Rewording failed
- **WHEN** rewording is off or its reply is rejected
- **THEN** the deterministic phrase from the backstop is spoken instead of the raw path

### Requirement: Paths are handled offline and in every speaker
The path phrase SHALL be produced without network access, in the Node speaker, in the browser page and in the phone build. It SHALL NOT change the text that is saved or shown, and it SHALL leave Ukrainian (Cyrillic) sentences unchanged.

#### Scenario: Offline
- **WHEN** `scripts/offline-check.sh` speaks a sentence containing a path with the network off
- **THEN** the path is spoken as a phrase

#### Scenario: Saved notification text
- **WHEN** a notification with a path is spoken
- **THEN** its `recent-notifications/*.txt` file still contains the original path
