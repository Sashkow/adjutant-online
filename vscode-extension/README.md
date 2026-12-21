# Adjutant Voice Notifications

Speaks one sentence in the Adjutant Online voice when work that took at least a minute (setting "Minimum Seconds") ends:

- a VS Code task finishes ("Task build complete after 42 seconds.");
- a terminal command finishes ("Command npm test failed with exit code 1.");
- Claude Code finishes a turn (the opening sentence of its final message).

Before a notification is spoken it is reworded by a Claude model (through Claude Code, a few seconds) so that it is easier to make out through the voice effect: short words become longer ones, abbreviations are spelled out. The rules are the `clear-speech` skill (`skills/clear-speech` in this repository); a copy is packaged with the extension at build time. This sends the notification text to Claude; the setting "Rephrase" turns it off, and if the call fails the original wording is spoken.

A notification in Ukrainian is spoken in Ukrainian, as written: the rewording step is skipped for it, because its rules are English.

Every notification opens by saying where it comes from: "Message from shop api." (in Ukrainian: "Повідомлення від проєкту …"). A failure or a turn that ends with a question is passed to the speaker as urgent (`--alert`); the speaker opens it with "Priority alert!" ("Увага!") only when it cuts into a reading in progress, and with nothing being read it is spoken without those words. The source is the VS Code project, else the folder the session runs in, else the terminal's name if it has a real one, else the session's topic; if none is known it says "another project".

A finished Claude Code turn also gets an outcome line after the opening words, chosen by one small model call that runs beside the rewording call (setting "Outcome Lines"): "Research complete." for a report or plan, "Upgrade complete." for a finished code change, "Your forces are under attack." when new work still fails and "Your base is under attack." when something that worked before is now broken. The two trouble lines make the notification urgent, are spoken only when the message itself states a failure, and are not repeated on the next turn of the same session. Whenever the judgement is missing or unsure, the notification is the ordinary one. Once per session, when its context is half full, "Additional supply depots required." is spoken ("Context Window Tokens" says how big the window is: 200,000 unless the session's usage is already above that).

On Linux the extension also watches the machine (setting "Machine Warnings"; the figures are under `adjutantVoice.machine.*`) and speaks fixed lines on their own, with no source: "Not enough minerals." when the processors are overloaded for a minute, "Insufficient Vespene gas." when available memory is below 8 % for 30 seconds, "Not enough energy." (urgent) when the battery is at 5 % or lower and not charging, "Heat exceeding recommended level." when the processor package is within 10 degrees of its recommended maximum for a minute, and "Heat level critical: shutdown imminent." (urgent) when a thermal zone is within 5 degrees of its critical trip point for 10 seconds. Each is spoken once while its condition lasts, and again only after it has cleared and half an hour has passed (five minutes for critical heat). With several windows open, one of them watches.

A notification takes the speaker from a reading in progress (the `spell` skill): the reading stops at once, the notification is spoken, and the reading then comes back, repeating the sentence that was cut. The turn that started a reading is not announced, so a reading never interrupts itself.

The speech itself is generated on this machine by the project's command-line speaker (`dist-cli/say.js`). Claude Code announcements need a Stop hook in `~/.claude/settings.json`; the command "Adjutant Voice: Install Claude Code Hook" adds it and "Remove" takes it out. Settings are under "Adjutant Voice".

The extension also carries out voice mode's session commands from `scripts/voice.sh`: it types `/adjutant-online` into another session's terminal (teleport), starts Claude Code in a new terminal tab (`open-session`; with `--window` only the window opened from that workspace file or folder takes it, and `--after` or `--group` places the tab in the editor area), closes a session's tab (`close-session`), and moves a session into another window by closing its tab and starting `claude --resume <id>` there (`move-session`). It types nothing else.

In a window with several folders, switching to another terminal reveals and expands that terminal's repository in the Explorer and collapses every other folder. This happens only while the Explorer and its "Session Tab" view are showing, with the view expanded (a message says so once, the first time a collapsed view stops it); the Explorer is never opened, and the terminal gets the keyboard back at once. The setting "Explorer Follow" turns it off.

Unofficial fan tool, not affiliated with the game's publisher.
