# main-branch-scope Specification

## Purpose
What `main` guarantees about working offline, its licences and what it reads. Created by archiving change slim-main-branch; its split into a slim `main` and a `full` branch was undone when `full` was merged back into `main` (3598d3f), so only the parts still true were kept.
## Requirements
### Requirement: The speaker works without the network after the model download
Once the voice models are in the cache, the speaker on `main` SHALL produce speech with no network access, and voice mode's speech recognition SHALL load with no network access once its model is in the cache. `main` SHALL include a script that checks this and reports the result.

#### Scenario: The offline check passes
- **WHEN** the English model is cached and `scripts/offline-check.sh` is run on Linux
- **THEN** it shows that the network is unreachable, a sound file of a sentence not spoken before is written, and the script reports success

#### Scenario: Voice mode is set up
- **WHEN** a Python with `faster-whisper` and its model is present and `scripts/offline-check.sh` is run on Linux
- **THEN** it also reports that the recognition model loads with the network unreachable

#### Scenario: The model is not cached
- **WHEN** `scripts/offline-check.sh` is run before any model was downloaded
- **THEN** it reports that the model must be downloaded first and how

#### Scenario: The system has no way to cut the network for one command
- **WHEN** `scripts/offline-check.sh` is run where `unshare` is not available
- **THEN** it says so and prints the manual check

### Requirement: The main branch lists the licence of every voice
The README on `main` SHALL list, for each voice model the speaker can download: where it comes from, the licence of the model, the data it was trained on with that data's licence, and the voice it was fine-tuned from, if any. Where the data of a voice or of its base voice is licensed for research only, the README SHALL say so in plain words and link to the licence. The README SHALL state that "Blizzard 2013" in the name of the Lessac data licence refers to the Blizzard Challenge and is not related to Blizzard Entertainment.

#### Scenario: A reviewer checks the English voice
- **WHEN** a reviewer reads the licences section of the README on `main`
- **THEN** the English voice is listed with its LibriTTS-R data (CC BY 4.0), its base voice `lessac`, and the research-only licence of the Blizzard 2013 Lessac data, with a link to that licence

#### Scenario: A reviewer checks the Ukrainian voice
- **WHEN** a reviewer reads the licences section of the README on `main`
- **THEN** the Ukrainian voice is listed with its data, that data's licence, and whether it was fine-tuned from another voice

#### Scenario: A reviewer sees the word Blizzard
- **WHEN** a reviewer reads "Blizzard 2013" in the licences section
- **THEN** the same section says that it is the Blizzard Challenge, a research contest in speech synthesis, and not Blizzard Entertainment

#### Scenario: The README draws no legal conclusion
- **WHEN** a reviewer reads the licences section
- **THEN** it states what each licence says and links to it, and does not claim that use at a company is or is not allowed

### Requirement: The repository says what it reads and carries a licence
The README on `main` SHALL state what the tool reads, where that text can go (the speaker, the phrase cache, and Claude through Claude Code when rewording is on), how to switch rewording off, and how to run the offline check. The repository SHALL have a `LICENSE` file at its root.

#### Scenario: A reviewer reads the README
- **WHEN** a reviewer opens the README on `main`
- **THEN** each of the items above is found without opening another file

#### Scenario: A reviewer looks for the licence
- **WHEN** a reviewer opens the root of the repository on `main`
- **THEN** a `LICENSE` file is there
