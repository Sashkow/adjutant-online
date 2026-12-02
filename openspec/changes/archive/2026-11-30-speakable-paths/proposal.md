## Why

On 2026-11-29 at 21:02 a notification ended with `/usr/share/backgrounds/MirrorbyUdayNakade.jpg`, and the voice turned it into noise. Nothing between the text and the phonemizer handles paths: slashes, file extensions and glued names such as `MirrorbyUdayNakade` reach espeak as written, and the voice effect then blurs whatever espeak guessed. The rewording step did not catch it either: the saved text still held the raw path. Agents mention files all the time, so this will keep happening.

## What Changes

- A file path in spoken text is said as a short phrase built from its parts, not read character by character:
  - In the Adjutant's own location manner ("Goliath repair bay located in sector 4."): the kind first with no article, then the name, then the place, for example "Picture file Mirror by Uday Nakade, located in the backgrounds folder of the system shared files".
  - `<Kind> <name>, located in <project> root` when the file sits directly in a project's top folder, for example "Package settings file, located in Adjutant Online root".
  - Relative paths are placed relative to the session's working folder with her relative place words: "at this location", "directly below our position", "beneath this area", "the adjacent docs folder", "within our defensive perimeter".
  - "Detected" replaces "located" when something was found in the file.
  - Middle folders are dropped. Only the file, its own folder and one larger place are said.
- The file name is split into words: at capitals, digits, `-`, `_` and `.`, and glued lower-case runs are split with a word list ("Mirrorby" becomes "Mirror by"). The extension becomes a kind word ("picture", "TypeScript file", "sound recording") rather than "dot j p g".
- The larger place is chosen from context: well-known system folders get fixed names, the home folder is "your home folder", a path inside a project is named after that project, and a relative path is placed relative to the working folder of the session that sent it.
- Two layers do this:
  - The clear-speech rules (used by notification rewording and by the spell skill) get a path rule, so the model writes the phrase with full context.
  - A deterministic backstop runs on all English text before synthesis, so a path that gets past the model (rewording off, failed, or ignored) is still spoken as a phrase.

## Capabilities

### New Capabilities
- `speakable-paths`: how file paths in spoken text are turned into a phrase. Covers splitting the file name into words, kind words for extensions, choosing the folder and the larger place, the "root" form, and both layers (the model rule and the backstop).

### Modified Capabilities
<!-- None: existing speech-synthesis requirements stay as they are; the backstop is a new requirement in its own capability. -->

## Impact

- `skills/clear-speech/SKILL.md` (copied into `vscode-extension/clear-speech.md` by `npm run build:vscode`): a new path rule plus examples. This also affects the `spell` skill, which uses the same rules.
- `src/tts/text.ts`: a new pure function `speakPaths(text, context)` with unit tests. It is called on the whole text before it is split into sentences, from the synthesis entry point (`src/tts/client.ts`).
- `src/node/say.ts` and the VS Code extension: pass context (project root and name, source session's project) to the backstop.
- A bundled English word list for splitting glued names. Its size must stay small because the browser page and the phone build load it too, and everything must keep working offline (`scripts/offline-check.sh`).
- Ukrainian text is out of scope for now (see design.md): the backstop leaves Cyrillic sentences alone, as rewording already does.
