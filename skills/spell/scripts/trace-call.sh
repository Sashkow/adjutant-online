# Caller trace for the voice entry points (sourced by read-aloud.sh and narrate.sh; say.js writes the same log).
# Temporary, to find who makes the voice say a stray word (the "help" sound, 2026-12-21).
#   trace_call <entry> <stdin-head> <args...>
# Appends one line to read-aloud.calls.log beside the installed scripts: time, entry point, arguments, the
# first 120 characters of the text, the working folder, the session variables and the chain of parent
# processes (pid and command line, five levels up). Never fails the caller; the log is kept under 4 MB.
trace_call() {
  {
    local log="${ADJUTANT_TRACE_LOG:-$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/read-aloud.calls.log}"
    local entry="$1" head="$2"; shift 2
    local size; size=$(stat -c %s "$log" 2>/dev/null || echo 0)
    [ "$size" -gt 4194304 ] && mv -f "$log" "$log.1"
    local chain="" pid=$$ i cmd ppid st
    for i in 1 2 3 4 5 6; do
      st=$(< "/proc/$pid/stat") || break; read -r _ ppid _ <<< "${st##*) }"   # after the name, which may hold spaces
      [ -n "$ppid" ] && [ "$ppid" != 0 ] || break
      pid=$ppid
      cmd=$(tr '\0\n\t' '   ' < "/proc/$pid/cmdline" 2>/dev/null | cut -c1-200)
      chain+=" <- [$pid] ${cmd% }"
      [ "$pid" = 1 ] && break
    done
    local args; args=$(printf '%q ' "$@")
    head=${head//$'\n'/ ⏎ }; head=${head//$'\t'/ }
    printf '%s\t%s\targs=%s\ttext=%s\tcwd=%s\tsession=%s\tchain=[%s] %s%s\n' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$entry" "${args% }" "${head:0:120}" "$PWD" \
      "${ADJUTANT_SESSION:-}${CLAUDE_CODE_SESSION_ID:+ cc=$CLAUDE_CODE_SESSION_ID}${CLAUDE_SESSION_ID:+ cs=$CLAUDE_SESSION_ID}" \
      "$$" "$(tr '\0\n\t' '   ' < /proc/$$/cmdline 2>/dev/null | cut -c1-200)" "$chain" >> "$log"
  } 2>/dev/null || true
}
