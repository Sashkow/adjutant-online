#!/usr/bin/env bash
# UserPromptSubmit hook: adds the short marker ⟦ctx-full⟧ to the prompt when the context window is 80 % full
# or more, and prints nothing at all below that. The spell skill's "A full context" habit starts from it.
# The fullness is read from the usage of the latest reply in the transcript (input + cache tokens), so it
# is one turn behind. The window size is not in the transcript: set ADJUTANT_CONTEXT_WINDOW (tokens,
# default 200000, use 1000000 for a 1M model) and ADJUTANT_CONTEXT_PERCENT (default 80).
window="${ADJUTANT_CONTEXT_WINDOW:-200000}"
limit="${ADJUTANT_CONTEXT_PERCENT:-80}"
command -v jq >/dev/null 2>&1 || exit 0
transcript=$(jq -r '.transcript_path // ""' 2>/dev/null)
[ -n "$transcript" ] && [ -r "$transcript" ] || exit 0
used=$(tac "$transcript" | grep -m1 '"cache_read_input_tokens"' | jq -r '.message.usage | (.input_tokens // 0) + (.cache_read_input_tokens // 0) + (.cache_creation_input_tokens // 0)' 2>/dev/null)
[[ "$used" =~ ^[0-9]+$ ]] || exit 0
percent=$(( used * 100 / window ))
[ "$percent" -ge "$limit" ] || exit 0
jq -n '{hookSpecificOutput: {hookEventName: "UserPromptSubmit", additionalContext: "⟦ctx-full⟧"}}'
