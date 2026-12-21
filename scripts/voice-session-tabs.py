#!/usr/bin/env python3
"""Closes a Claude Code session's tab, or moves a session into a given VS Code window (change command-center-tab-triggers).
  voice-session-tabs.py close <session name>
  voice-session-tabs.py move <session name> --window PATH [--after SESSION | --group right|left] [--wait SECONDS]
--window is a .code-workspace file or a folder, as for `voice.sh open-session`. One result line is printed:
close:
  closed <name>                0  the tab is closed and the session has ended
  unknown <name>               2  no session has exactly that name (or id)
  refused self|voice           2  the caller itself, or the session that holds the voice (its listener is followed)
  no-vscode <reason>           3  no window with the extension holds its terminal
  timeout <name>               4  the tab is closed but the process still runs after 10 seconds
move:
  moved <name> [<new id>] [unplaced]  0  the session runs in the target window; a new id only if it changed;
                                  unplaced: the extension checked and the tab is not where asked (why: on stderr)
  unknown | refused self|voice|busy   2  nothing was changed (busy: in the middle of a turn)
  no-window <path>             3  the target window is not open; nothing was changed
  no-vscode <reason>           3  its terminal is in no window with the extension; nothing was changed
  failed resume <id> <folder>  4  the old tab was closed but the session did not start again; run
                                  `claude --resume <id>` in <folder> to continue it
  failed start <folder>        4  the same for a session with no conversation yet
  failed <reason>              4  before anything changed: the id is not a UUID, or the folder is gone
  failed <reason>              4  anything else
A session already in the target window is only placed. Otherwise its tab is closed, it is waited for to end,
and `claude --resume <id>` is started in a new tab in the target window (VS Code cannot hand a live terminal to
another window without the owner picking it). Its id and conversation are kept. A session that has no conversation
yet (never had a prompt: nothing to resume, nothing to lose) is replaced by a fresh session: `moved <name> <new id>`.
Protocol: tab-request.json and tab-result.json in ~/.cache/adjutant-voice; the move's new tab uses open-request.json.
"""
import importlib.util
import json
import os
import re
import sys
import time
import uuid

_here = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('voice_open_session', os.path.join(_here, 'voice-open-session.py'))
op = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(op)
vt = op.vt

CACHE = vt.CACHE
TAB_REQUEST = os.path.join(CACHE, 'tab-request.json')
TAB_RESULT = os.path.join(CACHE, 'tab-result.json')
TAB_WAIT = 15       # seconds for a window to answer a close or place request (placing waits for VS Code at each step)
EXIT_WAIT = 10      # seconds for a closed session's process to end
UUID = re.compile(r'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$')


def voice_holder(sessions):
    """The pid of the session that follows the voice-mode listener (`voice.sh follow`), or 0."""
    pids = {s['pid'] for s in sessions}
    try:
        names = os.listdir('/proc')
    except OSError:
        return 0
    for name in names:
        if not name.isdigit():
            continue
        try:
            with open(f'/proc/{name}/cmdline', 'rb') as f:
                args = f.read().split(b'\0')
        except OSError:
            continue
        if any(a.endswith(b'voice.sh') for a in args) and b'follow' in args:
            for pid in vt.ancestors(int(name)):
                if pid in pids:
                    return pid
    return 0


def window_terminals():
    """{window pid: [shell pid, ...]} from each live window's terminal report."""
    out = {}
    try:
        names = os.listdir(CACHE)
    except OSError:
        return out
    for name in names:
        m = re.fullmatch(r'terminals-(\d+)\.json', name)
        if not m or not vt.alive(int(m.group(1))):
            continue
        try:
            with open(os.path.join(CACHE, name)) as f:
                out[int(m.group(1))] = [int(t.get('shellPid') or 0) for t in json.load(f)]
        except (OSError, ValueError, TypeError, AttributeError):
            continue
    return out


def tab_name(shell):
    return next((t['name'] for t in vt.load_terminals() if t['shell'] == shell), '')


def transcript(s):
    """The path of the session's saved conversation (Claude Code names the folder after the cwd, every other
    character than a letter or digit made '-')."""
    return os.path.join(vt.CONFIG, 'projects', re.sub(r'[^A-Za-z0-9]', '-', s['cwd']), f"{s['id']}.jsonl")


def session_mode(s):
    mode = op.last_mode(transcript(s))
    return mode if mode in op.MODES else ''


def resumable(s):
    """True if `claude --resume <id>` has a conversation to continue: the transcript exists and holds at least one
    message. A session that has never had a prompt has none (live check, 2026-12-18), and there is nothing to lose."""
    try:
        with open(transcript(s), 'rb') as f:
            for line in f:
                if b'"type":"user"' in line or b'"type":"assistant"' in line:
                    return True
    except OSError:
        pass
    return False


def tab_request(request):
    """Sends a close or place request and waits for the answer, or None."""
    op.remove(TAB_RESULT)
    os.makedirs(CACHE, exist_ok=True)
    tmp = TAB_REQUEST + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(request, f)
    os.replace(tmp, TAB_REQUEST)
    deadline = time.time() + TAB_WAIT
    while time.time() < deadline:
        try:
            with open(TAB_RESULT) as f:
                result = json.load(f)
            if result.get('id') == request['id']:
                return result
        except (OSError, ValueError):
            pass
        time.sleep(0.1)
    op.remove(TAB_REQUEST)
    return None


def wait_exit(pid, seconds):
    deadline = time.time() + seconds
    while time.time() < deadline:
        if not vt.alive(pid):
            return True
        time.sleep(0.1)
    return not vt.alive(pid)


def refusal(s, sessions, busy_too=False):
    me = vt.my_session(sessions)
    if s['pid'] == me:
        return 'refused self: that is this session'
    if s['pid'] == voice_holder(sessions):
        return f"refused voice: {s['name']} holds the voice; move the voice first"
    if busy_too and s['status'] and s['status'] != 'idle':
        return f"refused busy: {s['name']} is {s['status']}"
    return ''


def close_tab(s):
    """Closes the session's tab and waits for it to end: (line, code)."""
    if not any(s['shell'] in shells for shells in window_terminals().values()):
        return f"no-vscode: the terminal of {s['name']} is in no VS Code window with the extension", 3
    result = tab_request({'id': uuid.uuid4().hex, 'action': 'close', 'shellPid': s['shell'], 'time': time.time()})
    if not result:
        return 'no-vscode: no window answered the close request', 3
    if result.get('status') != 'closed':
        return f"failed {result.get('reason', 'the extension refused')}", 4
    if not wait_exit(s['pid'], EXIT_WAIT):
        return f"timeout {s['name']}: the tab is closed but the session still runs", 4
    return f"closed {s['name']}", 0


def cmd_close(name):
    sessions = vt.load_sessions()
    s = op.find_session(name, sessions, exact_only=True)  # closing the wrong session is not undone
    if not s:
        return f'unknown {name}', 2
    why = refusal(s, sessions)
    if why:
        return why, 2
    return close_tab(s)


def cmd_move(name, place, wait):
    sessions = vt.load_sessions()
    s = op.find_session(name, sessions, exact_only=True)  # closing the wrong session is not undone
    if not s:
        return f'unknown {name}', 2
    why = refusal(s, sessions, busy_too=True)
    if why:
        return why, 2
    target = place['window']
    windows = [w for w in op.load_windows() if op.window_matches(w, target)]
    if not windows:
        return f'no-window {target}: no open window was opened from it', 3
    terminals = window_terminals()
    fields = op.placement_request(place, sessions)
    if any(s['shell'] in terminals.get(w['pid'], []) for w in windows):
        result = tab_request({'id': uuid.uuid4().hex, 'action': 'place', 'shellPid': s['shell'], 'time': time.time(), **fields})
        if not result:
            return 'no-vscode: the target window did not answer the place request', 3
        if result.get('status') != 'placed':
            return f"failed {result.get('reason', 'the extension refused')}", 4
        if result.get('placed') is False:
            print(f"unplaced: {result.get('reason') or 'the tab is not where it was asked to go'}", file=sys.stderr)
            return f"moved {s['name']} unplaced", 0
        return f"moved {s['name']}", 0
    if not any(s['shell'] in shells for shells in terminals.values()):
        return f"no-vscode: the terminal of {s['name']} is in no VS Code window with the extension", 3
    # Everything that could stop the session from starting again is checked before its tab is closed.
    if not UUID.match(s['id'] or ''):
        return f"failed the session id of {s['name']} is not a UUID", 4
    if not os.path.isdir(s['cwd'] or ''):
        return f"failed the folder of {s['name']} ({s['cwd'] or '?'}) does not exist", 4
    sid, cwd, mode, tab = s['id'], s['cwd'], session_mode(s), tab_name(s['shell']) or op.DEFAULT_TAB
    resume = resumable(s)  # no conversation yet: a fresh session takes its place, with a new id
    line, code = close_tab(s)
    if code != 0:
        return line, code
    resume_failed = (f'failed resume {sid} {cwd}' if resume else f'failed start {cwd}'), 4
    before = {x['pid'] for x in vt.load_sessions()}
    request = {'id': uuid.uuid4().hex, 'repo': cwd, 'tab': tab, 'mode': mode,
               'time': time.time(), 'validFor': 10, **fields}
    if resume:
        request['resume'] = sid
    result, error = op.start_terminal(request, cwd, allow_new_window=False)
    if error:
        return resume_failed
    shell = int(result.get('shellPid') or 0)
    unplaced = ' unplaced' if result.get('placed') is False else ''
    if unplaced:
        print('unplaced: the new tab is not where it was asked to go', file=sys.stderr)
    deadline = time.time() + wait
    while time.time() < deadline:
        for x in vt.load_sessions():
            if x['pid'] in before or not x['name']:
                continue
            if resume and x['id'] == sid:
                return f"moved {x['name']}{unplaced}", 0
            if shell and x['shell'] == shell:
                return f"moved {x['name']} {x['id']}{unplaced}", 0
        time.sleep(0.5)
    return resume_failed


def main(argv):
    args = argv[1:]
    if len(args) == 2 and args[0] == 'close':
        line, code = cmd_close(args[1])
        print(line)
        return code
    if args and args[0] == 'move':
        parsed = op.parse_placement(args[1:])
        if parsed:
            place, rest = parsed
            wait = op.DEFAULT_WAIT
            if len(rest) == 3 and rest[1] == '--wait':
                try:
                    wait, rest = max(1.0, float(rest[2])), rest[:1]
                except ValueError:
                    rest = []
            if len(rest) == 1 and place.get('window'):
                line, code = cmd_move(rest[0], place, wait)
                print(line)
                return code
    print(__doc__.strip())
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
