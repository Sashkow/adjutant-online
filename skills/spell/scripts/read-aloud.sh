#!/bin/bash
# Speaks text in the Adjutant voice, one paragraph at a time.
#   read-aloud.sh < text      paragraphs are separated by blank lines
#   read-aloud.sh --stop      stop a reading that is in progress
#   read-aloud.sh --again     repeat the latest reading, word for word (a slow one slowly)
#   read-aloud.sh --slow < text   a slow reading: each line is spoken on its own, then a pause
#   read-aloud.sh -h | --help     this text; nothing is read. Any other option is refused.
# A paragraph may open with "[topic: SUBJECT]" and then "[voice: NAME]"; neither is spoken.
# In a slow reading a line may then open with "[hard]" (a hard part: a long pause after it, no blip;
# the owner's choice, 2026-12-10), and "[new]" before a word sounds the paragraph blip before it (a new term). Pauses:
# ADJUTANT_SLOW_PAUSE after an ordinary line (default 2.5 s), ADJUTANT_SLOW_HARD_PAUSE after a hard
# line and between paragraphs (default 7 s).
# The next paragraph is prepared while the current one plays, so the pauses stay short.
# The speaker program is built in the Adjutant Online project (npm run build:cli there).
# Set ADJUTANT_VOICE_CLI to use a copy somewhere else.
root="{{ADJUTANT_ROOT}}"
say="${ADJUTANT_VOICE_CLI:-$root/dist-cli/say.js}"
pidfile="${XDG_CACHE_HOME:-$HOME/.cache}/adjutant-voice/read-aloud.pid"
last="$(dirname "$pidfile")/last-reading.txt"   # what was said, for "show me the text" and --again
slowmark="$last.slow"   # present and not older than $last: the latest reading was a slow one
voice="$root/scripts/voice.sh"
relay_send="$(dirname "$(readlink -f "$0")")/relay-send.mjs"
relay_sock="$(dirname "$pidfile")/relay.sock"

# Caller trace (temporary, see trace-call.sh). A reading's text is copied to a file first, so the
# start of it can be logged and the rest of the script still reads all of it.
if source "$(dirname "$(readlink -f "$0")")/trace-call.sh" 2>/dev/null; then
  if [ -n "$1" ] && [ "$1" != "--slow" ]; then trace_call read-aloud.sh "" "$@"   # no reading: stdin is not touched
  else
    trace_head=""
    if trace_in="$(mktemp 2>/dev/null)" && cat > "$trace_in"; then
      exec < "$trace_in"; trace_head="$(head -c 400 "$trace_in")"; rm -f "$trace_in"
    fi
    trace_call read-aloud.sh "$trace_head" "$@"
  fi
fi

# With a message relay running, say.js returns as soon as the relay has queued the line. This waits until
# the relay has spoken it (nothing playing or waiting; another session's line may delay it), so the pauses
# of a slow reading and the order of paragraphs hold. Without a relay it returns at once.
relay_wait() {
  [ -S "$relay_sock" ] || return 0
  local reply end=$((SECONDS + 300))
  while [ "$SECONDS" -lt "$end" ]; do
    reply=$(node "$relay_send" status 2>/dev/null) || return 0
    [ -n "$reply" ] || return 0
    case "$reply" in *'"waiting":0,"playing":null'*) return 0 ;; esac
    sleep 0.2 & wait $!
  done
}

case "$1" in
  ''|--stop|--again|--slow) ;;
  -h|--help) sed -n '2,/^root=/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; exit 0 ;;
  *) echo "read-aloud.sh: unknown option $1; nothing was read (the text comes on standard input)" >&2; exit 2 ;;
esac
if [ "$1" = "--stop" ]; then
  [ -f "$pidfile" ] && pkill -TERM -g "$(cat "$pidfile")" 2>/dev/null
  # The speaker in progress runs in a group of its own (see below), so it is ended by name.
  [ -f "$pidfile.playing" ] && kill -TERM -- "-$(cat "$pidfile.playing" 2>/dev/null)" 2>/dev/null
  "$(dirname "$0")/narrate.sh" --stop > /dev/null 2>&1   # the lines of a narrated task, and its countdown
  node "$relay_send" stop > /dev/null 2>&1   # the relay's waiting readings and the one it plays
  rm -f "$pidfile" "$pidfile.playing"; echo "stopped"; exit 0
fi
if [ "$1" = "--again" ]; then
  [ -s "$last" ] || { echo "Nothing has been read aloud yet." >&2; exit 1; }
  copy="$(mktemp)"; cp "$last" "$copy"   # the reading below rewrites the file it is read from
  mode=(); [ -f "$slowmark" ] && [ ! "$last" -nt "$slowmark" ] && mode=(--slow)
  "$0" "${mode[@]}" < "$copy"; code=$?; rm -f "$copy"; exit $code
fi
slow=""; [ "$1" = "--slow" ] && slow=1
[ -f "$say" ] || { echo "The speaker is not built. Run: npm run build:cli (in $root)" >&2; exit 1; }

mkdir -p "$(dirname "$pidfile")"
set -m                      # own process group, so --stop can end the players too
echo "$(ps -o pgid= $$ | tr -d ' ')" > "$pidfile"
trap 'rm -f "$pidfile" "$pidfile.playing"' EXIT
# With job control each speaker runs in a group of its own, so --stop has to end it by name:
# the speaker that is playing (or waiting for a notification to finish) and its audio player.
trap '[ -n "$playing" ] && kill -TERM -- "-$playing" 2>/dev/null; exit 143' TERM INT
# The turn that starts a reading would announce itself over it. This marker tells the
# notifier to stay silent once for this folder (see the VS Code extension).
quiet="$(dirname "$pidfile")/quiet"; mkdir -p "$quiet"
find "$quiet" -type f -mmin +2 -delete 2>/dev/null   # markers nobody used are out of date after 30 s
touch "$quiet/$(printf %s "$PWD" | sha1sum | cut -c1-40)"

: > "$last"; rm -f "$slowmark"
playing=""; count=0; para=""
speak() {
  [ -z "${para//[[:space:]]/}" ] && return
  # A reading opens with the double beep; each later paragraph with the short blip.
  local lead=(--double-beep); [ "$count" -gt 0 ] && lead=(--blip)
  # A paragraph that opens with "[voice: NAME]" is spoken in that version of the voice (a demonstration).
  local whole="$para" text="$para" about=()
  # "[topic: SUBJECT]" is not spoken. It names the paragraph for the words that lead back into
  # it after a notification has interrupted the reading ("Where was I? Oh yes: SUBJECT.").
  if [[ "$text" =~ ^\[topic:\ *([^]]*)\]\ *(.*)$ ]]; then
    about=(--topic "${BASH_REMATCH[1]}"); text="${BASH_REMATCH[2]}"
  fi
  if [[ "$text" =~ ^\[voice:\ *([a-z]+)\]\ *(.*)$ ]]; then
    text="${BASH_REMATCH[2]}"
    case "${BASH_REMATCH[1]}" in
      base)  lead+=(--link '#rate=1&pitch=0&formant=0&onsetLift=0&bodyDb=0&midDb=0&shelfDb=0&doubleMix=0&echoMix=0&reverbMix=0&combFeedback=0&gritMix=0&hpHz=60&lpHz=12000') ;;  # the speech model alone
      metal) lead+=(--link '#echoMix=0&reverbMix=0&combFeedback=0&gritMix=0') ;;  # delivery, tone and the 12 ms doubling only
      early) lead+=(--link '#midHz=1500&midDb=-10&shelfHz=5500&echoMix=0.5&echoFeedback=0.2&reverbMix=0.3&combFeedback=0.72') ;;  # the effect before the clarity pass
      *) ;;  # "current" or unknown: the voice as it is now
    esac
  fi
  node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --no-play "${lead[@]}" -- "$text" || { echo "could not prepare a paragraph" >&2; para=""; return; }
  [ -n "$playing" ] && { wait "$playing"; relay_wait; }
  node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --kind reading "${lead[@]}" "${about[@]}" -- "$text" & playing=$!   # already prepared, so this only plays it
  echo "$playing" > "$pidfile.playing"
  printf '%s\n\n' "$whole" >> "$last"
  count=$((count + 1)); para=""
}

# A slow reading: one line at a time, prepared while the line before plays, then a pause.
slow_reading() {
  local lines=() ends=() i n kind text whole lead about pause=""
  while IFS= read -r line || [ -n "$line" ]; do
    if [ -z "${line//[[:space:]]/}" ]; then
      [ "${#lines[@]}" -gt 0 ] && ends[$(( ${#lines[@]} - 1 ))]=1
    else lines+=("$line"); fi
  done
  n=${#lines[@]}
  trap 'rm -f "$pidfile" "$pidfile.playing"; touch "$slowmark"' EXIT
  touch "$slowmark"
  local newpara=1
  for ((i = 0; i < n; i++)); do
    whole="${lines[$i]}"; text="$whole"; about=()
    if [[ "$text" =~ ^\[topic:\ *([^]]*)\]\ *(.*)$ ]]; then about=(--topic "${BASH_REMATCH[1]}"); text="${BASH_REMATCH[2]}"; fi
    kind=plain
    if [[ "$text" =~ ^\[hard\]\ *(.*)$ ]]; then kind=hard; text="${BASH_REMATCH[1]}"; fi
    # The opening sound: the double beep for the reading, the blip for a later paragraph; nothing for any other line.
    if [ "$count" -eq 0 ]; then lead=(--double-beep)
    elif [ -n "$newpara" ]; then lead=(--blip)
    else lead=(--plain); fi
    node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --no-play "${lead[@]}" -- "$text" || { echo "could not prepare a line" >&2; continue; }
    [ -n "$playing" ] && { wait "$playing"; relay_wait; }
    [ -n "$pause" ] && { sleep "$pause" & wait $!; }   # wait, so a stop ends the pause at once
    # A spoken stop in voice mode ends the reading between lines.
    if [ -x "$voice" ] && "$voice" stop-requested 2>/dev/null; then echo "stopped by voice"; break; fi
    node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --kind reading "${lead[@]}" "${about[@]}" -- "$text" & playing=$!
    echo "$playing" > "$pidfile.playing"
    printf '%s\n' "$whole" >> "$last"
    count=$((count + 1))
    if [ -n "${ends[$i]}" ]; then
      newpara=1; printf '\n' >> "$last"; pause="${ADJUTANT_SLOW_HARD_PAUSE:-7}"
    else
      newpara=""; [ "$kind" = hard ] && pause="${ADJUTANT_SLOW_HARD_PAUSE:-7}" || pause="${ADJUTANT_SLOW_PAUSE:-2.5}"
    fi
  done
  [ -n "$playing" ] && { wait "$playing"; relay_wait; }
  echo "read $count line(s) aloud, slowly"
  exit 0
}
[ -n "$slow" ] && slow_reading

while IFS= read -r line || [ -n "$line" ]; do
  if [ -z "${line//[[:space:]]/}" ]; then speak; else para="${para:+$para }$line"; fi
done
speak
[ -n "$playing" ] && { wait "$playing"; relay_wait; }
echo "read $count paragraph(s) aloud"
