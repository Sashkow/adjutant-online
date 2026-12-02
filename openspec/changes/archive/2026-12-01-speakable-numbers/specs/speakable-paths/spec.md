## MODIFIED Requirements

### Requirement: Ordinary slashes are left alone
The system SHALL NOT treat a token as a path unless it starts with `/`, `~/`, `./` or `../`, or contains a `/` and ends in a known extension, or is a bare name with a known extension. Tokens that are not paths SHALL be passed on unchanged by the path step, so that the number and time steps can read them.

#### Scenario: Fractions, dates and word pairs
- **WHEN** the text contains "1/2", "11/29" or "read/write"
- **THEN** the path step leaves those tokens unchanged, and "read/write" reaches the voice unchanged
