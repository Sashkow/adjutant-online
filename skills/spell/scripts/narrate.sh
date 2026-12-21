#!/bin/bash
# Speaks the progress of a task, one short line at a time, in the Adjutant voice.
#   narrate.sh --start                      begin a narrated task (forgets the lines of the last one)
#   narrate.sh "line"                       queue one line; it is dropped if it waits too long
#   narrate.sh --keep "line"                queue a line that must be heard (problem, question, closing line)
#   narrate.sh --keep --comlink "line"      the same, opened with the briefing's com-link blip (many transmissions)
#                                           --keep and --comlink are options wherever they stand, also after the line
#   narrate.sh [--kind K] [--task KEY] ...  tag the line for the message relay (if one runs): K is progress (the
#                                           default for an ordinary line), answer (the default for --keep),
#                                           conclusion or alert; KEY names the task. Options come before the line.
#   narrate.sh --countdown SECONDS "event"  speak "Ten/Five/One minute(s) until event." at those marks
#   narrate.sh --countdown-cancel           the wait ended early: forget the marks not yet spoken
#   narrate.sh --stop                       end the line being spoken, the queue and the countdown
#   narrate.sh --keep -- "--line"           a line that starts with "--": everything after -- is the line
#   narrate.sh -h | --help                  this text; nothing is spoken. Any other unknown "--word" is refused.
# Every call returns at once. Lines are spoken in the order they were sent. The lines of a task are
# kept as one reading, so read-aloud.sh --again (/respell) repeats them all.
root="{{ADJUTANT_ROOT}}"
say="${ADJUTANT_VOICE_CLI:-$root/dist-cli/say.js}"
cache="${XDG_CACHE_HOME:-$HOME/.cache}/adjutant-voice"
session="${ADJUTANT_SESSION:-${CLAUDE_CODE_SESSION_ID:-}}"
state="$cache/narration"          # (per session when the session is known) count: lines so far; last.pid: the line before; pids/, timers/: what --stop ends
last="$cache/last-reading.txt"
STALE_SECONDS="${ADJUTANT_STALE_SECONDS:-15}"   # an ordinary line that has waited this long is out of date
[ -n "$session" ] && state="$state/$session"   # one narration per session: another session's --start must not end this one's lines
mkdir -p "$state/pids" "$state/prepared" "$state/timers" "$cache/quiet"
# Caller trace (temporary, see trace-call.sh); the internal --play step is the same line again and is not logged.
[ "$1" != "--play" ] && source "$(dirname "$(readlink -f "$0")")/trace-call.sh" 2>/dev/null && trace_call narrate.sh "" "$@"

# The turn that narrates would also be announced by the notifier, over its own closing line.
# This marker keeps the notifier silent once for this folder; every line renews it.
quiet() {
  find "$cache/quiet" -type f -mmin +2 -delete 2>/dev/null   # markers nobody used are out of date after 30 s
  touch "$cache/quiet/$(printf %s "$PWD" | sha1sum | cut -c1-40)"
}

end_all() {  # each queued line and each timer runs in a session of its own
  for f in "$state"/pids/* "$state"/timers/*; do
    [ -e "$f" ] || continue
    kill -TERM -- "-$(basename "$f")" 2>/dev/null
    rm -f "$f"
  done
  rm -f "$state"/prepared/* 2>/dev/null
}

usage() { sed -n '2,/^root=/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; }

case "$1" in
  -h|--help) usage; exit 0 ;;
  --stop) end_all; rm -f "$state/last.pid"
    node "$(dirname "$(readlink -f "$0")")/relay-send.mjs" stop > /dev/null 2>&1   # the relay's waiting readings and the one it plays
    echo "stopped"; exit 0 ;;
  --start)
    end_all; rm -f "$state/last.pid"
    echo 0 > "$state/count"; : > "$last"; : > "$state/log"; quiet   # log: what was spoken or dropped, and when
    echo "narration started"; exit 0 ;;
  --countdown-cancel)
    for f in "$state"/timers/*; do
      [ -e "$f" ] || continue
      kill -TERM -- "-$(basename "$f")" 2>/dev/null; rm -f "$f"
    done
    echo "countdown cancelled"; exit 0 ;;
  --countdown)
    total="$2"; event="$3"
    [[ "$total" =~ ^[0-9]+$ ]] && [ -n "$event" ] || { echo "usage: narrate.sh --countdown SECONDS \"event\"" >&2; exit 2; }
    set=0
    for mark in 600 300 60; do
      [ "$total" -gt "$mark" ] || continue
      if [[ "$event" =~ [а-яіїєґА-ЯІЇЄҐ] ]]; then   # Ukrainian: the event is given in the genitive ("кінця збірки")
        case $mark in 600) line="До $event ще десять хвилин." ;; 300) line="До $event ще п'ять хвилин." ;; *) line="До $event ще одна хвилина." ;; esac
      else
        case $mark in 600) line="Ten minutes until $event." ;; 300) line="Five minutes until $event." ;; *) line="One minute until $event." ;; esac
      fi
      setsid "$0" --timer "$((total - mark))" "$line" > /dev/null 2>&1 < /dev/null &
      touch "$state/timers/$!"; set=$((set + 1))
    done
    echo "countdown set: $set mark(s)"; exit 0 ;;
  --timer)   # internal: one mark of a countdown
    trap 'rm -f "$state/timers/$$"' EXIT
    sleep "$2" & wait $!
    "$0" -- "$3"; exit 0 ;;
  --play)    # internal: speak one queued line when the line before it is done
    lead="$2"; keep="$3"; before="$4"; text="$5"
    trap 'rm -f "$state/pids/$$" "$state/prepared/$$"' EXIT
    trap 'exit 143' TERM INT
    # One line is prepared at a time, in order: lines prepared together each take several times longer,
    # and the first words of a report then wait behind the last (measured 2026-12-18).
    while [ -n "$before" ] && kill -0 "$before" 2>/dev/null && [ ! -e "$state/prepared/$before" ]; do sleep 0.1; done
    node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --no-play "$lead" -- "$text" || exit 1          # prepared while earlier lines are still speaking
    touch "$state/prepared/$$"
    queued=$(date +%s)                                       # the wait counts from when the line could have been spoken
    while [ -n "$before" ] && kill -0 "$before" 2>/dev/null; do sleep 0.1; done
    waited=$(( $(date +%s) - queued ))
    if [ "$keep" != keep ] && [ "$waited" -gt "$STALE_SECONDS" ]; then   # the work has moved on
      echo "$(date +%T) dropped after ${waited} s: $text" >> "$state/log"; exit 0
    fi
    echo "$(date +%T) spoken after ${waited} s: $text" >> "$state/log"
    kind="${ADJUTANT_KIND:-$([ "$keep" = keep ] && echo answer || echo progress)}"
    node "$say" --origin "${ADJUTANT_ORIGIN:-owner}" --kind "$kind" ${ADJUTANT_TASK:+--task "$ADJUTANT_TASK"} "$lead" -- "$text" & wait $!
    exit 0 ;;
esac

while [ "$1" = "--kind" ] || [ "$1" = "--task" ]; do   # tags for the relay; the playing step reads them from the environment
  if [ "$1" = "--kind" ]; then export ADJUTANT_KIND="$2"; else export ADJUTANT_TASK="$2"; fi
  shift 2
done
keep=""; comlink=""; words=(); rest=""
for arg in "$@"; do   # an option after the line is still an option: "--comlink" was once spoken aloud as a word
  if [ -n "$rest" ]; then words+=("$arg"); continue; fi   # after --, everything is the line
  case "$arg" in
    --) rest=1 ;;
    --keep) keep=keep ;;
    --comlink) comlink=1 ;;
    -h|--help) usage; exit 0 ;;
    --[A-Za-z]*)   # an unknown option is never spoken ("--help" once was, as "help")
      echo "narrate.sh: unknown option $arg; nothing was queued (to speak a line that starts with \"--\", put -- before it)" >&2; exit 2 ;;
    *) words+=("$arg") ;;
  esac
done
text="${words[*]}"
[ -n "${text//[[:space:]]/}" ] || { echo "usage: narrate.sh [--keep] \"line\"" >&2; exit 2; }
[ -f "$say" ] || { echo "The speaker is not built. Run: npm run build:cli (in $root)" >&2; exit 1; }

quiet
count=$(cat "$state/count" 2>/dev/null || echo 0)
lead="--blip"; [ "$count" -eq 0 ] && lead="--double-beep"   # a task opens with the double beep
[ -n "$comlink" ] && lead="--comlink"                         # a report of many transmissions
echo $((count + 1)) > "$state/count"
printf '%s\n\n' "$text" >> "$last"
before=$(cat "$state/last.pid" 2>/dev/null)
setsid "$0" --play "$lead" "${keep:-drop}" "$before" "$text" > /dev/null 2>&1 < /dev/null &
echo $! > "$state/last.pid"; touch "$state/pids/$!"
echo "queued"
