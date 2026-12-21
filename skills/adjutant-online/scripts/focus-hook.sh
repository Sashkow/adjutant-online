#!/usr/bin/env bash
# UserPromptSubmit hook: tells the message relay which project the owner has just turned to, when a
# request is typed into a session. Does nothing when no relay runs. Never blocks the prompt.
input=$(cat)
prompt=$(printf '%s' "$input" | jq -r '.prompt // ""' 2>/dev/null)
cwd=$(printf '%s' "$input" | jq -r '.cwd // ""' 2>/dev/null)
[ -n "${prompt//[[:space:]]/}" ] && [ -d "$cwd" ] || exit 0
case "$prompt" in "<cross-session-message"*|"Another Claude session sent a message"*) exit 0 ;; esac   # a peer's turn, not the owner's
[ -S "${XDG_CACHE_HOME:-$HOME/.cache}/adjutant-voice/relay.sock" ] || exit 0
top=$(git -C "$cwd" rev-parse --show-toplevel 2>/dev/null) || top="$cwd"
script="$(dirname "$(readlink -f "$0")")/../../spell/scripts/relay-send.mjs"   # the spell skill installed beside this one
node "$script" focus "$(basename "$top")" >/dev/null 2>&1 &
exit 0
