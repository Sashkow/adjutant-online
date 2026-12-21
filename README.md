# Adjutant Online

A calm, metallic ship's-computer voice for your own machine. It speaks one sentence when a long task, a terminal command or a Claude Code turn finishes in VS Code, it reads Claude Code's replies aloud on request, and in voice mode you can talk with a Claude Code session and hear the answers. Speech is generated, and recognised, on the computer itself, in English and Ukrainian.

Unofficial fan tool. Not affiliated with Blizzard Entertainment. No game audio is used or shipped.

## What is in this repository

- **The speaker**, a command-line program: `node dist-cli/say.js "Task complete."`
- **VS Code notifications**, an extension that calls the speaker: `vscode-extension/`
- **Three Claude Code skills that speak**: `skills/spell`, `skills/respell`, `skills/clear-speech`. They turn text into speech and take no sound in.
- **Voice mode**, a spoken conversation with a Claude Code session: the skills `skills/adjutant-online`, `skills/adjutant-offline` and `skills/adjutant-teleport`, and the listener `scripts/voice-listen.py` with its helper `scripts/voice.sh`.
- **The web page**: type text and hear it in the browser, with a tuning page for the effect.
- **A Firefox extension** that reads the selected text of a web page aloud.
- **The Claude Desktop effect**, which puts the sound of Claude Desktop's own voice mode through the voice effect. It is a different thing from the voice mode above.
- **Phone voice**, a small server on the laptop that plays the voice in the Claude phone app, reached from the internet.

**When the microphone is used.** Only while voice mode is on: from the command `/adjutant-online` in a Claude Code session until `/adjutant-offline`, a typed "stop", or the spoken words "Adjutant offline". The speaker, the notifications and the three speaking skills never open the microphone. Voice mode is optional: without `faster-whisper` installed it cannot start, and the rest works the same.

**What accepts connections from the network.** Only the phone voice server, and only while it runs; nothing else listens on the network.

The sections up to "Ukrainian" are about the speaker, the notifications, the skills and voice mode; the other parts follow after it.

## What it reads, and where that text goes

**It reads**

- the name, exit code and duration of a finished VS Code task;
- the command line, exit code and duration of a finished terminal command (only the program name and up to two plain words are spoken);
- the last reply of a finished Claude Code turn, the session's title and its timing, from the session's transcript file;
- with the skills: the reply you ask it to read;
- in voice mode: the sound of the microphone, and the sound the computer itself is playing (to tell your voice from its own).

It does not read source files, the clipboard or the open editor.

**That text goes to**

- the speaker on this machine, and from there to the loudspeaker or headphones;
- the cache of spoken phrases, `~/.cache/adjutant-voice/spoken/`, as sound files (the last 200 phrases);
- **Claude, through Claude Code**, when rewording is on. Before a notification is spoken it is reworded so that it is easier to make out through the voice effect. The call uses no tools, no connectors and no saved session. To switch it off, set `adjutantVoice.rephrase` to `false` in the VS Code settings; nothing then leaves the machine.

**In voice mode, sound goes to**

- the speech recogniser on this machine (`faster-whisper`, model `small`). The sound is held in memory, cut into phrases and recognised; it is not written to disk and not sent anywhere.
- Only the recognised **text** leaves the listener: to the Claude Code session that switched voice mode on, where it is handled like a typed message, and so reaches Claude as any prompt does.
- The recognised text is also written to two files under `~/.cache/adjutant-voice/voice/`: `events.log` (emptied each time voice mode starts) and `debug.log` (why each phrase was kept or dropped).

An open microphone also hears other people in the room. On speakers, phrases recorded while the computer plays sound are dropped; with headphones nothing is dropped.

A spoken request that would change files or cannot be undone is not carried out at once: the Adjutant says what she understood, and you have to repeat part of the action aloud (a bare "yes" is not enough). An action that cannot be undone then waits four seconds, in which "stop" or "wait" cancels it.

There is no telemetry and no analytics.

**The only downloads** are the voice models, fetched once from Hugging Face at a fixed revision and kept in `~/.cache/adjutant-voice/models/`: English (79 MB) the first time anything is spoken, Ukrainian (77 MB) the first time Ukrainian text is spoken. Voice mode adds one more, the first time it starts: the recognition model (464 MB), from Hugging Face into `~/.cache/huggingface/`. After that neither the speaker nor the recogniser needs the network; see "Check that it works offline".

## Install

Needs Node.js 20 or newer and a sound player (`paplay`, `pw-play`, `aplay`, `afplay` or `ffplay`).

```bash
git clone https://github.com/Sashkow/adjutant-online.git
cd adjutant-online
npm ci
npm run build:cli
node dist-cli/say.js "Voice check."        # downloads the English model on the first run
npm test                                   # optional: the unit tests
```

`npm ci` installs the packages named in `package-lock.json`, all from the npm registry. Two of them run a script at install time: `onnxruntime-node` (the model runtime; `.npmrc` tells it not to download graphics-card libraries) and `fsevents` (macOS only).

The speaker's options: `--out file.wav` writes the sound to a file, `--no-play` does not play it, `--link <address>` takes voice settings from a link made on the project's page.

### VS Code notifications

```bash
npm run build:vscode
code --install-extension adjutant-voice-notify.vsix
```

What it announces and its settings are described in [vscode-extension/README.md](vscode-extension/README.md). The extension runs the speaker from this folder, so the folder has to stay where it was built. For Claude Code turns, run the command "Adjutant Voice: Install Claude Code Hook" in VS Code; "Remove Claude Code Hook" takes it out again.

### Claude Code skills

```bash
scripts/install-skills.sh
```

It copies the skills in `skills/` into `~/.claude/skills/`, writes the path of this folder into them, and adds one hook to `~/.claude/settings.json` so that `/respell` repeats a reading without a model call (the hook needs `jq`). If a skill of the same name is already installed and differs, the old one is moved to `~/.claude/skills-replaced/` first. The script prints what it did.

- `/spell` reads the last reply aloud; `/spell <task>` does the task and reports its milestones aloud.
- `/respell` repeats the last reading, word for word.
- `clear-speech` rewords a sentence so that it survives the voice effect.
- `/adjutant-online` and `/adjutant-offline` switch voice mode on and off; see below.

To leave voice mode out, delete `skills/adjutant-online` and `skills/adjutant-offline` from your copy before running the script.

Edit skills in `skills/` and install them again, not in `~/.claude/skills/`.

### Voice mode

Voice mode needs the skills above, PulseAudio or PipeWire with its PulseAudio tools (`parec`, `pactl`), and a Python that has `faster-whisper`:

```bash
python3 -m venv .venv
.venv/bin/pip install faster-whisper
```

`scripts/voice.sh` uses the Python named in `VOICE_PYTHON`, or else the `.venv` in this folder. Then type `/adjutant-online` in a Claude Code session. It answers aloud in one to three sentences; code and detail stay on screen. English and Ukrainian are recognised, phrase by phrase. The listener's own tests: `python3 -m unittest scripts/voice_listen_test.py`.

A request may be as long as `VOICE_MAX_PHRASE` seconds (240 by default). Only the pause at its end, `VOICE_END_SILENCE` (3.5 seconds), ends it earlier. A phrase that is mostly computer sound still ends at 30 seconds. A request longer than the limit is delivered as far as it went, and a `CUT` line says so. A long request is recognised in stretches of about 25 seconds while it is spoken, so the answer comes soon after the last word.

When several Claude Code sessions talk to each other, only the session that asked speaks: when the reply arrives it says "Message from" and the sender's name, then the report, with or without voice mode. The session that answered, and the notifier for that turn, stay silent. A session that speaks about a message from another session may have a slightly different voice (`--variant a|b|c|d`; setting `adjutantVoice.variants`), so the speakers can be told apart.

Spoken reviews and reports can use sentence frames taken from the Adjutant's own lines; they are listed with their sources in `skills/clear-speech/references/adjutant-style.md`.

The two spoken lines of the confirmation ("Nuclear missile ready." and "Nuclear launch, detected.") are kept in `src/node/lines/`, spoken once by this project's voice and re-pitched (`scripts/shape-line.py`, which needs `pip install pyworld soundfile`). No game audio is in them.

## Check that it works offline

```bash
scripts/offline-check.sh
```

On Linux it starts the speaker in a place with no network at all (`unshare -rn`), first shows that the model site cannot be reached from there, and then has a sentence that was never spoken before written to a sound file. If voice mode is set up, it also loads the recognition model there. Where `unshare` is not available it prints the check to do by hand.

## Remove

```bash
code --uninstall-extension local.adjutant-voice-notify
scripts/install-skills.sh --remove
rm -rf ~/.cache/adjutant-voice
rm -rf ~/.cache/huggingface/hub/models--Systran--faster-whisper-small   # voice mode's recognition model
```

Run "Adjutant Voice: Remove Claude Code Hook" before uninstalling the extension, if you installed the hook. Then delete this folder.

## Ukrainian

Nothing needs to be switched on: a sentence with Cyrillic letters goes to the Ukrainian voice, and words in Latin letters inside it ("git", "say.js") are spoken by the English voice.

- The Ukrainian speaker is shaped towards the English one (pitch, voice size, tone) so both sound like one Adjutant: `src/tts/uk/match.ts`.
- The model has to be told where the stress falls. `src/tts/uk/uk-stress.bin.gz` holds the stress of 2.8 million word forms, built by `scripts/build-uk-stress.py` from the dictionary of the [ukrainian-word-stress](https://github.com/lang-uk/ukrainian-word-stress) project. A stress mark already in the text ("за́мок") is kept.
- Numbers are spelled out in Ukrainian (`src/tts/uk/numbers.ts`), in the basic form: "3 помилки" is right, "у 2 файлах" comes out as "у два файлах".

## The web page

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # unit tests
npm run build     # static site in dist/
npm run preview   # serve dist/
```

The page runs the voice in the browser: a stock text-to-speech voice (WASM, in a worker) played through a Web Audio effect chain. GitHub Pages builds it from `main`.

### Tuning the voice

The defaults in `src/effect/params.ts` were fitted to measurements of a reference recording
(pitch, pitch range, echo delay, spectrum balance, level); see `openspec/.../design.md`, section 12.
They have not been checked by ear. To tune them:

1. `npm run dev`, then open `/spike.html` (dev server only; it is not part of the build).
2. Load a speech file, or synthesise a clip with the box on the page, and loop it.
3. Move sliders; use the bypass boxes and the Dry toggle to compare.
4. Press **Export parameters** and paste the JSON into `OVERRIDES` in `src/effect/preset.ts`.

Reference recordings used for comparison belong in `reference/`, which is git-ignored. Never commit them.

### Comparing engines and voices

Both pages accept query overrides, for A/B listening:

- Default: Piper LibriTTS-R, speaker 100. `?voice=<0-903>` picks another of its 904 speakers, for example `?voice=731`.
- `?engine=kokoro&voice=<id>`, for example `?engine=kokoro&voice=af_bella`, uses Kokoro instead.

The tone defaults are fitted to the default speaker; other voices may want different Tone settings.

## Firefox extension: read the selection aloud

`npm run build:extension` writes the extension to `dist-extension/` and packs it as `adjutant-read-aloud.xpi`.

To try it: open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on…" and pick the `.xpi`. Firefox removes temporary add-ons when it restarts; a permanent install needs the package signed by Mozilla (`web-ext sign`, unlisted) or a Firefox build that allows unsigned add-ons (Developer Edition, Nightly, ESR).

Select text, then right-click and choose "Read aloud (Adjutant voice)", click the toolbar button, or press Alt+Shift+A. The button and shortcut also stop the reading. The voice model (about 80 MB) is downloaded on first use and kept; everything else is inside the package. To change the voice, paste a link from the page into the extension's preferences.

Sources: `extension/` (manifest, background page, preferences) and `src/extension/` (text chunking). The voice and effect code is shared with the page.

## Claude Desktop through the effect (live)

`scripts/claude-voice-fx.sh` plays Claude Desktop's voice mode through the Adjutant effect as it speaks: the metal,
the doubling, the echo and the room, over Claude's own voice (its speaker and pitch stay Claude's; only the speaker's
own speech gets the delivery). Build once with `npm run build:live` (writes `dist-cli/live.js`), then:

    scripts/claude-voice-fx.sh          # on: Claude Desktop's sound goes through the effect (start it before or after the app)
    scripts/claude-voice-fx.sh stop     # off: back to the speakers as it was
    scripts/claude-voice-fx.sh status

It makes a PulseAudio null sink, `adjutant_fx`, moves Claude Desktop's streams there (found by their process under
`/usr/lib/claude-desktop`, new ones as they open), and runs `parec` from its monitor into `src/node/live.ts`, the same
effect chain as `buildChain`, out to the default output (about 0.1 s later). Other programs are not touched.
`ADJUTANT_FX_LINK='#echoMix=0'` (or a page address) changes the settings. Use headphones: Claude's echo cancelling
expects its own plain voice, so from the speakers it may hear itself and stop talking.

## Phone voice (Claude app on Android)

A small MCP App server on the laptop runs the same speaker and returns an audio player into a chat in a claude.ai Project, "Adjutant voice", through a custom connector and a Tailscale Funnel. Type `say <text>` (spoken exactly) or `spell <text>` (reworded for the ear first) and tap Play. The laptop must be on. Setup, the Funnel's public address and how to stop it: [phone/README.md](phone/README.md).

## How speakers take turns

Speakers take turns through a lock file, so two voices never overlap. A notification (`say.js --priority`) takes the speaker from a reading: the reading stops and, when the notification has been said, comes back by a fixed rule over where it was cut (`src/node/interrupt.ts`): the paragraph again, or a return phrase and the cut sentence, or a continuing phrase and the next sentence.

## Layout

- `src/node/` the speaker: rendering, the phrase cache, turn-taking, interruption
- `src/effect/` the voice effect: parameters, default preset, effect chain, offline renderer
- `src/tts/` the Piper voices, the browser worker and engine adapters, sentence splitting, Ukrainian stress and numbers
- `src/page/` the web page; `src/spike/` the tuning page
- `extension/`, `src/extension/` the Firefox extension
- `phone/` the phone voice server
- `presentations/` recorded explainers
- `vscode-extension/` the notifications
- `skills/` the Claude Code skills; `scripts/install-skills.sh` installs them
- `scripts/voice-listen.py`, `scripts/voice.sh`, `scripts/voice-teleport.py` voice mode's listener, its helper and the teleport between sessions
- `scripts/voice-open-session.py`, `scripts/voice-session-tabs.py` open a Claude Code session in a repository (`voice.sh open-session`, with `--window`, `--after` or `--group right` to choose the window and the editor group), close a session's tab (`voice.sh close-session`) and move a session into another window (`voice.sh move-session`); the VS Code extension carries them out
- `scripts/claude-voice-fx.sh`, `src/node/live.ts` the Claude Desktop effect
- `openspec/` the specifications and the history of changes

Two specifications, `voice-effect` and `speech-synthesis`, describe the voice as a whole.

## Branches

Everything is on `main`. The branch `full` is kept as it was when the two lines were joined again, and is no longer worked on.

## Credits and licences

The code and documents of this repository are under the MIT licence: [LICENSE](LICENSE). The voice models are not part of the repository and are not covered by that licence. This section says what each licence is and links to it; it draws no conclusion about what is allowed where.

### Voices

Both voices come from the [rhasspy/piper-voices](https://huggingface.co/rhasspy/piper-voices) collection on Hugging Face, which is labelled MIT as a whole. They are fetched at the revision pinned in `src/tts/engines/piper.ts`, and every downloaded file is checked against the SHA-256 kept in `src/tts/engines/checksums.ts`; a file that does not match is not used.

| | English | Ukrainian |
|---|---|---|
| Model | `en_US-libritts_r-medium`, speaker 100 | `uk_UA-ukrainian_tts-medium`, speaker "tetiana" |
| Trained on | [LibriTTS-R](http://www.openslr.org/141/) | data named as [OHF-Voice/voice-datasets](https://github.com/OHF-Voice/voice-datasets) |
| Licence of that data | CC BY 4.0 | CC0 |
| Training, from the model card | "Fine-tuned from English lessac medium" | "Trained from scratch" |
| Base voice | `en_US-lessac-medium`, trained on the Blizzard 2013 Lessac data | none |

**The English voice descends from a voice trained on research-only data.** The data behind `lessac` is under the [Blizzard 2013 Lessac licence](https://www.cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html), a research licence from Voice Factory International and Lessac Technologies. It grants use "exclusively for Research Purposes only" and excludes "any commercial purpose", naming voice synthesis products and services. The licence speaks of the recordings and their data; it does not say whether a model trained on them, a voice fine-tuned from such a model, or the speech such a voice produces, is covered. The publishers of Piper [write](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md) that voices descending from `lessac` are being trained again from other base voices, under the same names.

**"Blizzard 2013" is not Blizzard Entertainment.** The name comes from the Blizzard Challenge, a yearly research contest in speech synthesis, for which those recordings were released in 2013. It has no connection with the game company whose character this project imitates.

The Ukrainian model card names the dataset repository above, which states CC0 for its datasets; that repository's list of languages has no Ukrainian entry.

### Packages the speaker loads

| Package | Licence |
|---|---|
| [onnxruntime-node](https://www.npmjs.com/package/onnxruntime-node) (runs the voice model) | MIT |
| [node-web-audio-api](https://www.npmjs.com/package/node-web-audio-api) (the effect chain) | BSD 3-Clause |
| [phonemizer](https://www.npmjs.com/package/phonemizer) (turns English text into sounds) | Apache 2.0 |

The `phonemizer` package includes [eSpeak NG](https://github.com/espeak-ng/espeak-ng), which is licensed under the GNU General Public License, version 3 or later.

### What voice mode adds

| Part | Licence |
|---|---|
| [faster-whisper](https://github.com/SYSTRAN/faster-whisper) (speech recognition) | MIT |
| [CTranslate2](https://github.com/OpenNMT/CTranslate2) (runs the recognition model) | MIT |
| The recognition model, [Systran/faster-whisper-small](https://huggingface.co/Systran/faster-whisper-small), a conversion of OpenAI's Whisper | MIT |

`pip` installs further packages that these depend on; their licences were not all checked.

### Other

- **Speech engine design:** [Piper](https://github.com/OHF-Voice/piper1-gpl), by the Open Home Foundation (earlier `rhasspy/piper`). This project runs Piper's voice models with its own code; it does not include Piper's program.
- **Ukrainian word stress:** the dictionary of [ukrainian-word-stress](https://github.com/lang-uk/ukrainian-word-stress) by lang-uk (MIT licence), repacked as `src/tts/uk/uk-stress.bin.gz`.
- **Comparison engine on the web page:** [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) (Apache 2.0), through `kokoro-js`.
- **The two prepared lines** in `src/node/lines/` were spoken by this project's voice and re-pitched with a vocoder (`scripts/shape-line.py`). No game audio is in them.

The Adjutant is a character of StarCraft, by Blizzard Entertainment. This project imitates the style of that voice with a synthetic one. It uses and ships no game audio; a few of her short phrases are quoted in the skills and the design notes, as markers of her manner.

Similar projects by others, and how they differ, are noted in [docs/related-projects.md](docs/related-projects.md).
