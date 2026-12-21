#!/usr/bin/env python3
"""Opens a new Claude Code session in a repository, in a VS Code terminal tab (change open-session-in-repo).
  voice-open-session.py <repo path> [tab name] [--wait SECONDS] [--window PATH] [--after SESSION | --group right|left]
A VS Code window that has the repository open gets a new tab (the most recently focused one, if several do);
otherwise the folder is opened in a new window with `code --new-window`. With --window (a .code-workspace file,
or a folder) only the window opened from it takes the tab, even when the repository has a window of its own, and
no window is ever opened. --after puts the tab in the editor group of that session's tab, directly after it;
--group puts it in the right or left editor group (change command-center-tab-triggers). The new session starts
in the permission mode of the calling session. One result line is printed, with exit status:
  opened <session name>        0  the session is registered (listed by `voice.sh sessions`)
  opened <name> unplaced       0  the same, but the --after session has no tab there: the tab is in the left group
  bad-path <path>              2  missing, not the top folder of a git repository, or outside the home folder
  no-vscode <reason>           3  no window took the request and none could be opened
  no-window <path>             3  --window names no open window that took the request
  timeout <tab>                4  the terminal started but no session registered in time; the tab stays open
  failed <reason>              4  anything else
--wait is the time allowed for registration after the terminal starts (default 30 seconds).
Protocol: open-request.json and open-result.json, and the extension's window-<pid>.json, in ~/.cache/adjutant-voice.
"""
import importlib.util
import json
import os
import shutil
import subprocess
import sys
import time
import uuid

_spec = importlib.util.spec_from_file_location('voice_teleport', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice-teleport.py'))
vt = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(vt)

CACHE = vt.CACHE
REQUEST = os.path.join(CACHE, 'open-request.json')
RESULT = os.path.join(CACHE, 'open-result.json')
CLAIM_WAIT = 10           # seconds for an open window to take the request and place its tab
NEW_WINDOW_WAIT = 30      # seconds for a new window's extension to start the terminal
NEW_WINDOW_VALIDITY = 60  # seconds a request stays valid once a new window is being opened
DEFAULT_WAIT = 30         # seconds for the session to register after the terminal starts
DEFAULT_TAB = 'claude'
# The modes `claude --permission-mode` accepts. "default" means no flag.
MODES = {'acceptEdits', 'auto', 'bypassPermissions', 'manual', 'dontAsk', 'plan'}


def check_repo(path):
    """The repository's real top folder, or None."""
    home = os.path.realpath(os.path.expanduser('~'))
    real = os.path.realpath(os.path.expanduser(path))
    if not os.path.isdir(real) or not (real + os.sep).startswith(home + os.sep) or real == home:
        return None
    try:
        top = subprocess.run(['git', '-C', real, 'rev-parse', '--show-toplevel'], capture_output=True, text=True, timeout=10)
    except (OSError, subprocess.SubprocessError):
        return None
    if top.returncode != 0 or os.path.realpath(top.stdout.strip()) != real:
        return None
    return real


def last_mode(transcript):
    """The latest permissionMode recorded in a transcript, or ''."""
    try:
        with open(transcript, 'rb') as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 2_000_000))
            text = f.read().decode('utf8', 'replace')
    except OSError:
        return ''
    key = '"permissionMode":"'
    i = text.rfind(key)
    if i < 0:
        return ''
    j = text.find('"', i + len(key))
    return text[i + len(key):j] if j > 0 else ''


def caller_mode(sessions):
    """The calling session's permission mode, if it is one `claude --permission-mode` accepts; else ''."""
    me = vt.my_session(sessions)
    s = next((s for s in sessions if s['pid'] == me), None)
    if not s:
        return ''
    folder = s['cwd'].replace('/', '-').replace('.', '-').replace('_', '-')
    mode = last_mode(os.path.join(vt.CONFIG, 'projects', folder, f"{s['id']}.jsonl"))
    return mode if mode in MODES else ''


def load_windows():
    """[{pid, folders, focusedAt}] from every VS Code window whose extension is still running."""
    out = []
    try:
        names = os.listdir(CACHE)
    except OSError:
        return out
    for name in names:
        if not (name.startswith('window-') and name.endswith('.json')):
            continue
        try:
            pid = int(name[len('window-'):-len('.json')])
        except ValueError:
            continue
        if not vt.alive(pid):
            continue
        try:
            with open(os.path.join(CACHE, name)) as f:
                w = json.load(f)
            out.append({'pid': pid, 'folders': [os.path.realpath(p) for p in w.get('folders', [])],
                        'workspaceFile': os.path.realpath(w['workspaceFile']) if w.get('workspaceFile') else '',
                        'focusedAt': float(w.get('focusedAt') or 0)})
        except (OSError, ValueError, TypeError, AttributeError):
            continue
    return out


def window_matches(w, target):
    """True if window w is the one `target` names: its workspace file, or its only folder."""
    t = os.path.realpath(os.path.expanduser(target))
    if w.get('workspaceFile'):
        return w['workspaceFile'] == t
    return len(w['folders']) == 1 and w['folders'][0] == t


def find_session(name, sessions, exact_only=False):
    """The session whose name or id is `name` (the caller's own included); else, unless exact_only, the one
    teleport would pick; else None."""
    n = vt.norm(name)
    exact = [s for s in sessions if vt.norm(s['name']) == n or s['id'] == name.strip()]
    if len(exact) == 1:
        return exact[0]
    if exact_only:
        return None
    kind, found = vt.resolve(name, sessions, vt.load_terminals(), vt.my_session(sessions))
    return found if kind == 'ok' else None


def write_request(request):
    os.makedirs(CACHE, exist_ok=True)
    tmp = REQUEST + '.tmp'
    with open(tmp, 'w') as f:
        json.dump(request, f)
    os.replace(tmp, REQUEST)


def remove(path):
    try:
        os.unlink(path)
    except OSError:
        pass


def wait_result(rid, seconds):
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            with open(RESULT) as f:
                result = json.load(f)
            if result.get('id') == rid:
                return result
        except (OSError, ValueError):
            pass
        time.sleep(0.1)
    return None


def find_new_session(before, shell, repo):
    for s in vt.load_sessions():
        if s['pid'] in before or not s['name']:
            continue
        if s['shell'] == shell or (not shell and os.path.realpath(s['cwd']) == repo):
            return s
    return None


def open_window(code, repo):
    subprocess.Popen([code, '--new-window', repo], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL,
                     stderr=subprocess.DEVNULL, start_new_session=True)


def parse_placement(args):
    """Takes --window, --after and --group out of args: (placement dict, rest) or None when they are wrong."""
    place, rest = {}, []
    i = 0
    while i < len(args):
        if args[i] in ('--window', '--after', '--group'):
            if i + 1 >= len(args) or not args[i + 1].strip():
                return None
            place[args[i][2:]] = args[i + 1].strip()
            i += 2
            continue
        rest.append(args[i])
        i += 1
    if 'after' in place and 'group' in place:
        return None
    if place.get('group', 'right') not in ('right', 'left'):
        return None
    return place, rest


def parse_args(args):
    parsed = parse_placement(args)
    if parsed is None:
        return None
    place, args = parsed
    wait, rest = DEFAULT_WAIT, []
    i = 0
    while i < len(args):
        if args[i] == '--wait' and i + 1 < len(args):
            try:
                wait = max(1.0, float(args[i + 1]))
            except ValueError:
                return None
            i += 2
            continue
        rest.append(args[i])
        i += 1
    if not 1 <= len(rest) <= 2:
        return None
    tab = rest[1].strip() if len(rest) == 2 and rest[1].strip() else DEFAULT_TAB
    return rest[0], tab, wait, place


def placement_request(place, sessions):
    """The request fields for a placement: window, afterShell or group. afterShell is 0 for an unknown session."""
    out = {}
    if place.get('window'):
        out['window'] = os.path.realpath(os.path.expanduser(place['window']))
    if place.get('after'):
        s = find_session(place['after'], sessions)
        out['after'] = place['after']
        out['afterShell'] = s['shell'] if s else 0
    if place.get('group'):
        out['group'] = place['group']
    return out


def start_terminal(request, repo, allow_new_window=True):
    """Sends an open request and waits for a window to start the terminal: (result, None) or (None, (line, code))."""
    remove(RESULT)
    write_request(request)
    result = None
    target = request.get('window')
    windows = load_windows()
    if target:
        if any(window_matches(w, target) for w in windows):
            result = wait_result(request['id'], CLAIM_WAIT)
        if not result:
            remove(REQUEST)
            return None, (f'no-window {target}: no open window was opened from it, or its extension did not answer', 3)
        return result, None
    if any(repo in w['folders'] for w in windows):
        result = wait_result(request['id'], CLAIM_WAIT)
    if not result and allow_new_window:
        code = shutil.which('code')
        if not code:
            remove(REQUEST)
            return None, ('no-vscode: no window has the repository open and the code command was not found', 3)
        request.update(time=time.time(), validFor=NEW_WINDOW_VALIDITY)
        write_request(request)
        try:
            open_window(code, repo)
        except OSError as e:
            remove(REQUEST)
            return None, (f'no-vscode: could not run code ({e})', 3)
        result = wait_result(request['id'], NEW_WINDOW_WAIT)
        if not result:
            remove(REQUEST)
            return None, ("no-vscode: the new window's extension did not start the terminal", 3)
    if not result:
        remove(REQUEST)
        return None, ('no-vscode: no window took the request', 3)
    if result.get('status') != 'started':
        return None, (f"failed {result.get('reason', 'the extension refused')}", 4)
    return result, None


def main(argv):
    parsed = parse_args(argv[1:])
    if not parsed:
        print(__doc__.strip())
        return 2
    path, tab, wait, place = parsed
    repo = check_repo(path)
    if not repo:
        print(f'bad-path {path}: not the top folder of a git repository under the home folder')
        return 2
    sessions = vt.load_sessions()
    before = {s['pid'] for s in sessions}
    rid = uuid.uuid4().hex
    request = {'id': rid, 'repo': repo, 'tab': tab, 'mode': caller_mode(sessions), 'time': time.time(), 'validFor': 10,
               **placement_request(place, sessions)}
    result, error = start_terminal(request, repo)
    if error:
        print(error[0])
        return error[1]
    shell = int(result.get('shellPid') or 0)
    unplaced = ' unplaced' if result.get('placed') is False else ''
    deadline = time.time() + wait
    while time.time() < deadline:
        s = find_new_session(before, shell, repo)
        if s:
            print(f"opened {s['name']}{unplaced}")
            return 0
        time.sleep(0.5)
    print(f'timeout {tab}: the terminal started but no session registered within {wait:g} seconds')
    return 4


if __name__ == '__main__':
    sys.exit(main(sys.argv))
