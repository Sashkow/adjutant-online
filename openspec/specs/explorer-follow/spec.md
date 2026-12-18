# explorer-follow Specification

## Purpose
In a VS Code window with several folders, the Explorer shows the active terminal's repository and collapses the rest, without opening the Explorer or taking focus. Created by change command-center-tab-triggers.
## Requirements
### Requirement: The Explorer reveals the active terminal's repository
In a window with more than one workspace folder, when the active terminal changes, the extension SHALL reveal that terminal's repository root in the Explorer and expand it, and SHALL collapse every other root, so that only the active terminal's repository is open (owner's change after the first live check, 2026-12-18). The repository is the workspace folder that holds the working folder of the terminal's Claude Code session, or else the terminal's own working folder. Collapsing SHALL NOT close any editor. It SHALL do nothing when that folder is not a workspace folder, and nothing when the setting `adjutantVoice.explorerFollow` is off.

#### Scenario: Switch to an scv tab
- **WHEN** the owner switches from main to a tab whose session works in `ari-ose-lab`, with the Explorer showing
- **THEN** the `ari-ose-lab` root is revealed and expanded, every other root is collapsed, and no editor is closed

#### Scenario: Folder outside the workspace
- **WHEN** the active terminal works in a folder that is not a workspace folder
- **THEN** the Explorer is unchanged

### Requirement: Following never opens the Explorer or takes focus
The reveal SHALL happen only while the Explorer is already visible in the side bar, which the extension tells by its own "Session Tab" view in the Explorer being visible; that view SHALL be shown expanded by default, and the first time the follow is skipped because it is not visible, a one-time message SHALL say how to turn the follow on. It SHALL NOT open the side bar, switch it to the Explorer, or bring the Explorer forward, and it SHALL NOT move keyboard focus from the terminal: every key the owner types after a switch SHALL reach the terminal.

#### Scenario: Side bar shows another view
- **WHEN** the side bar shows Source Control and the owner switches tabs
- **THEN** the side bar still shows Source Control

#### Scenario: Session Tab view collapsed
- **WHEN** the follow is first skipped in a window with several folders because the Session Tab view is not showing
- **THEN** a message says once that the follow works only while that view is expanded and showing, and it is not shown again

#### Scenario: Typing right after a switch
- **WHEN** the owner switches to a tab and types at once
- **THEN** all the typed text appears in that terminal

