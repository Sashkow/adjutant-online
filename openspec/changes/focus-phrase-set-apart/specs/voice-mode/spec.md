## ADDED Requirements

### Requirement: A long spoken request is delivered whole
The system SHALL deliver what the owner says as one request until the end silence is reached, and SHALL NOT end a request in the middle of speech because it has lasted thirty seconds.

#### Scenario: A request of fifty seconds without a long pause
- **WHEN** the owner speaks for fifty seconds with no pause as long as the end silence
- **THEN** one request is delivered, containing all of it

#### Scenario: A pause shorter than the end silence
- **WHEN** the owner pauses for two seconds in the middle of a request and goes on
- **THEN** both parts are delivered as one request

#### Scenario: A pause longer than the end silence
- **WHEN** the owner is silent for longer than the end silence and then speaks again
- **THEN** two requests are delivered

### Requirement: The longest request is a setting with a safe default
The system SHALL take the longest length of one request from a setting, with a default long enough for a spoken explanation, and SHALL keep a shorter limit for sound that is gated as computer sound.

#### Scenario: A broadcast plays without pauses
- **WHEN** computer sound or a broadcast runs for several minutes without a gap
- **THEN** no phrase grows beyond the limit for gated sound, and listening goes on

#### Scenario: The owner speaks longer than the setting allows
- **WHEN** a request reaches the longest length while the owner is still speaking
- **THEN** the owner is told on screen that the request was cut at that length

### Requirement: Recognition of a long request starts before it ends
The system SHALL begin recognising the finished stretches of a long request while the owner is still speaking, so that the wait after the last word does not grow with the length of the request.

#### Scenario: A request of ninety seconds
- **WHEN** the owner finishes a request of ninety seconds
- **THEN** the request is delivered after the end silence and the recognition of its last stretch only

#### Scenario: One text, one language
- **WHEN** a long request was recognised in several stretches
- **THEN** it is delivered once, as one text, in one language

#### Scenario: A stop word inside a long request
- **WHEN** the owner says "stop" in the middle of a long request
- **THEN** the stop is acted on at once, as for a short phrase

### Requirement: No word is lost where stretches meet
The system SHALL cut a long request into stretches only at a dip in loudness, so that the joined text has every word once.

#### Scenario: Reading back
- **WHEN** the owner reads a known text of sixty seconds aloud
- **THEN** the delivered request has no word missing or doubled at the places where stretches met
