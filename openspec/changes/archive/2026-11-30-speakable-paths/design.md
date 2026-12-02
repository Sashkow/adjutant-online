## Context

Spoken text takes one of two routes to the voice:

```
 notification (VS Code extension)          spell skill reading
        │                                          │
        ▼                                          ▼
 rephrase.js: Haiku + clear-speech rules    model applies clear-speech rules
        │   (falls back to original)               │
        └────────────────┬─────────────────────────┘
                         ▼
              say.js / page / phone  →  client.ts: checkText, splitParagraphs
                         ▼
              piper.ts: split clauses at , ; :  →  respell(clause)  →  espeak  →  Piper
```

Today a path passes through every step untouched. `respell()` only runs per clause, after the text is split, which is too late to insert commas or rearrange words. The rewording step can do the job well because it has context, but it is optional, can fail, and falls back to the raw text.

## Goals / Non-Goals

**Goals:**
- Any Unix-style path (absolute, `~/…`, or relative with at least one `/`) and any bare file name with a known extension is spoken as a phrase, never character by character.
- The phrase follows one of the two shapes the user asked for:
  - `<file> located in the <folder> folder of <larger place>`
  - `<file> in <project>'s root`
- The file name is split into real words where it can be.
- Works offline, in Node, in the browser page and in the phone build.

**Non-Goals:**
- URLs, Windows paths, and `file:line` references beyond dropping the line number. Room is left for them later.
- Ukrainian phrasing. Cyrillic sentences are left alone, as `rephrase()` already does.
- Changing what is shown on screen or saved in `recent-notifications/*.txt`. The saved text keeps the original wording so the listener can look the path up.

## Decisions

### 1. Two layers: a model rule first, a deterministic backstop always

The clear-speech rule gives the best phrasing, because the model sees the whole notification ("Message from integrative gene expression analysis…") and can name the larger place sensibly. The backstop guarantees that a path never reaches espeak whatever happened upstream. It only runs on text that still contains a path, so text the model already fixed comes through unchanged.

*Alternative considered:* backstop only. This is predictable, but it cannot tell that a wallpaper is "the system's shared files" in a meaningful way beyond a fixed table, and it would phrase every path the same way. *Model only:* this fails exactly in the case that triggered this change.

### 2. The backstop is a pure function on the whole text, before sentence splitting

`speakPaths(text, context): string` lives in `src/tts/text.ts`. It is called in `client.ts` right after `checkText` and before `splitParagraphs`, so the commas it adds become normal clause pauses. The 1,000-character limit is checked on the original text. If the rewritten text grows past it, the result is trimmed by dropping the larger place first.

`context` is optional: `{ home?: string, position?: string, projects?: Array<{ root: string, name: string }> }`. `position` is the working folder of the session that is speaking, or that sent the notification. Node callers (`say.ts`, the extension) fill it. The page and phone pass nothing, so they use the fixed table and say relative paths by their folder alone.

### 3. Recognising a path

A token counts as a path if it is:
- one whitespace-free run that starts with `/`, `~/`, `./` or `../`, or
- one that contains a `/` and ends in a known extension.

A bare `name.ext` with a known extension counts as a file name. Trailing sentence punctuation is split off first, so `….jpg.` keeps its full stop. A `:12` or `:12:5` line suffix is dropped. Tokens that look like fractions or dates (`1/2`, `11/29`) and words joined by a slash (`and/or`, `read/write`) are not paths, because they have no extension and no leading anchor.

### 4. The phrase, in the Adjutant's manner

The shape follows her own location lines (`reference/adjutant-lines-admiral-po.md`): "Goliath repair bay located in sector 4.", "Override Terminal located in sector 12.", "Vice Admiral Stukov detected in Sector 8." The thing comes first, named by its kind and with no article, then the verb, then the place.

```
 /usr/share/backgrounds/MirrorbyUdayNakade.jpg
  └── larger place ──┘ └─ folder ─┘ └─ name ─┘└ext┘

 "Picture file Mirror by Uday Nakade, located in the backgrounds folder of the system shared files"
```

- **File:** the kind, then the split name: "Picture file Mirror by Uday Nakade". Well-known names use their role alone ("Package settings file", "Read-me file"). An unknown extension gives `<ext letters> file` ("T F file deploy").
- **Verb:** the backstop always says "located". The clear-speech rule may say "detected" when the sentence reports that something was found in the file ("Merge conflict detected in TypeScript file text, …").
- **Folder:** the immediate parent, split into words the same way. Hidden folders lose the dot (`.claude` becomes "claude").
- **Place for an absolute path**, first match wins:
  1. Inside a known project: "of the `<project>` project", or the root form `located in <project> root` when the file's folder is the root.
  2. A fixed table: `/usr/share` is "the system shared files", `/etc` is "the system settings", `/tmp` is "the temporary files", `/var/log` is "the system logs", `/usr/bin` and `/usr/local/bin` are "the installed programs", `~/.cache` is "your cache folder", `~/.config` is "your settings folder".
  3. Under `home`: "your home folder".
  4. Otherwise the grandparent folder's name, split into words ("of the thoughtbubble folder").
- If the parent is the larger place itself (`~/notes.md`), drop the folder: "Markdown document notes, located in your home folder".
- A path ending in `/` is a folder: "Backgrounds folder, located in the system shared files".

### 4a. Relative paths: places relative to "our position"

A relative path is said relative to the session's working folder ("our position"), using her relative place words instead of naming a larger place. This is the one place where words from her world are allowed in. It is the user's choice, and it is an exception to the clear-speech rule that the frame adds no places.

| The path | Spoken place | Example |
|---|---|---|
| `file`, `./file` (in the working folder) | "at this location" | "Read-me file, located at this location" |
| `sub/file` (one level down) | "in the `<sub>` folder, directly below our position" | "Shell script voice, located in the scripts folder, directly below our position" |
| `a/b/file` (two or more levels down) | "in the `<b>` folder, beneath this area" | "TypeScript file text, located in the tts folder, beneath this area" |
| `../x/file` (a sibling folder) | "in the adjacent `<x>` folder" | "Markdown document notes, located in the adjacent docs folder" |
| `../file` (the parent folder) | "just outside our position" | |
| `../../…` and higher | the absolute-path rules, once resolved against the working folder | |
| an absolute path inside the working folder's project, but not below the working folder | "within our defensive perimeter", after the folder | "Settings file tsconfig, located in the extension folder, within our defensive perimeter" |

If the working folder is unknown (the page and the phone), a relative path keeps only its folder: "TypeScript file text, located in the tts folder".

### 5. Splitting a name into words

1. Split at `-`, `_`, `.`, spaces, digit/letter boundaries, and case changes (`UdayNakade` becomes `Uday Nakade`, `HTTPServer` becomes `HTTP Server`).
2. Any remaining all-letter piece of 7 or more letters that is not in the word list is split by minimum-cost segmentation over the word list, Zipf-style word costs as in the `wordninja` approach. It is accepted only if every part is in the list and no part is a single letter other than "a". `Mirrorby` becomes `Mirror by`, while `Nakade` (6 letters) is kept as is.
3. Acronyms of up to 4 capitals are spaced as letters, so espeak spells them ("A P I").

**Word list:** the 20,000 most common English words, lower-case, one per line, gzip-compressed (about 70 KB). It is built once by a script from a permissively licensed frequency list and committed under `src/tts/data/`. It is loaded lazily the first time a glued run is met. *Alternative considered:* function-word heuristics only (split a trailing "by", "of" and so on). This is tiny, but it gives false splits ("Shelby" would become "Shel by") and cannot handle `backgroundimage`. A full 100k list is too large for the phone build.

### 6. Kind words for extensions

A small table in `text.ts`:
- picture: jpg, jpeg, png, gif, webp, svg
- sound recording: wav, mp3, ogg, flac
- video: mp4, webm, mkv
- document: pdf, md (Markdown document), txt (text file), docx
- TypeScript file: ts, tsx
- JavaScript file: js, mjs, cjs
- Python script: py
- shell script: sh
- settings file: json, yaml, yml, toml
- web page: html
- style sheet: css
- archive: zip, tar, gz, xpi, vsix
- log file: log

The kind word comes first and has no article: "Picture file", "Sound recording", "Markdown document". Well-known exact names are said by their role alone: `package.json` is "Package settings file", `README.md` is "Read-me file", `LICENSE` is "Licence file", `SKILL.md` is "Skill file", `.gitignore` is "Git ignore list".

### 7. Clear-speech rule

Add repair **E. Path** to Step 2 of `skills/clear-speech/SKILL.md`. It applies the same shapes (decision 4), the relative-place words (decision 4a) and the same name splitting. It tells the model to choose the larger place from what the message is about, to drop it when the message already makes it obvious, and to say "detected" instead of "located" when something was found in the file. It also updates the frame table's "located in" row and records the exception to the no-added-places rule for relative paths. A path counts as one risky word, and it does not use up the three-repair budget, because it is never left alone. Add examples: the wallpaper path, `package.json` in the project root, `scripts/voice.sh` directly below our position, and a merge conflict "detected" in a file. `accept()` in `rephrase.js` must not reject a rewording only because it is longer: the path rule can add up to about 60 characters. The 1.6× + 70 margin already covers this, and a test pins it.

## Risks / Trade-offs

- [The segmentation mis-splits a name] → Only runs of 7+ letters not in the list are split, and only when every part is a listed word. Tests cover real names from this machine (`MirrorbyUdayNakade`, `voice_listen_test`, `adjutant-online`, `img2threejs`).
- [Word list size and the offline guarantee] → It is committed to the repo and lazy-loaded, about 70 KB gzipped. `scripts/offline-check.sh` gains a sentence with a path.
- [Over-matching ordinary text such as "and/or" or "1/2"] → Recognition needs an anchor (`/`, `~/`, `./`) or a known extension, and tests list the cases that must stay untouched.
- [Longer speech] → The middle folders are dropped, and the phrase is usually shorter to say than spelling the path out.
- [Her relative place words sound odd for plain files ("at this location")] → They apply only to relative paths. Listen to them in task 6.2, and if any phrase grates, replace it in the table without changing the rest.
- [Double processing: the model already produced the phrase] → The backstop only acts on tokens that still look like paths, so the model's prose passes through unchanged.

## Open Questions

- Is "our position" the notifying session's working folder, or its project root? This draft uses the working folder.
- Should the project name come from the folder name ("adjutant online"), from `package.json` `name`, or from the notification's source label? The proposal is: source label for the session's own project, otherwise the folder name split into words.
- Should URLs get the same treatment ("a link on github dot com") in this change or the next?
