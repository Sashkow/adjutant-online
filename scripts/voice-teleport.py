#!/usr/bin/env python3
"""Moves Adjutant voice mode to another Claude Code session (the adjutant-teleport skill).

  voice-teleport.py sessions          one line per other Claude Code session: name, state, project, tab, topic;
                                      then one line per named tab with no session: -, no-session, -, tab
  voice-teleport.py teleport TARGET   find the session TARGET names and ask the VS Code extension to type
                                      /adjutant-online into its terminal; prints one result line
  voice-teleport.py arrived           exit 0 if this session was just woken by a teleport, else 1

The sessions come from Claude Code's own registry (~/.claude/sessions/<pid>.json). The extension
reports its terminals in terminals-<pid>.json and answers a request in teleport-result.json, both in
~/.cache/adjutant-voice. Results of `teleport` (first word), with exit status:
  sent <name>                0  the command was typed into the target's terminal
  ambiguous <names…>         2  several sessions match; ask which one is meant
  no-session <tab>           3  the tab runs no Claude Code session
  no-match | self | busy | no-terminal | no-extension | failed   4
"""
import json
import os
import sys
import time

HOME = os.path.expanduser('~')
CONFIG = os.environ.get('CLAUDE_CONFIG_DIR') or os.path.join(HOME, '.claude')
CACHE = os.path.join(os.environ.get('XDG_CACHE_HOME') or os.path.join(HOME, '.cache'), 'adjutant-voice')
REQUEST = os.path.join(CACHE, 'teleport-request.json')
RESULT = os.path.join(CACHE, 'teleport-result.json')
REQUEST_MAX_AGE = 10      # seconds; the extension ignores older requests
RESULT_WAIT = 5           # seconds to wait for the extension
ARRIVAL_MAX_AGE = 120     # seconds after which a sent result no longer counts as an arrival


def alive(pid):
    try:
        os.kill(pid, 0)
        return True
    except (OSError, ValueError):
        return False


def parent(pid):
    try:
        with open(f'/proc/{pid}/stat') as f:
            return int(f.read().rsplit(')', 1)[1].split()[1])
    except (OSError, IndexError, ValueError):
        return 0


def ancestors(pid):
    seen = []
    while pid > 1 and pid not in seen:
        seen.append(pid)
        pid = parent(pid)
    return seen


def topic(cwd, session_id):
    """The session's title, as Claude Code names it, from the end of its transcript."""
    folder = cwd.replace('/', '-').replace('.', '-').replace('_', '-')
    path = os.path.join(CONFIG, 'projects', folder, f'{session_id}.jsonl')
    try:
        with open(path, 'rb') as f:
            f.seek(0, 2)
            f.seek(max(0, f.tell() - 2_000_000))
            lines = f.read().decode('utf8', 'replace').split('\n')
    except OSError:
        return ''
    made = ''
    for line in reversed(lines):
        if '-title"' not in line:
            continue
        try:
            entry = json.loads(line)
        except ValueError:
            continue
        if entry.get('type') == 'custom-title' and (entry.get('customTitle') or entry.get('title')):
            return str(entry.get('customTitle') or entry.get('title'))
        if entry.get('type') == 'ai-title' and entry.get('aiTitle') and not made:
            made = str(entry['aiTitle'])
    return made


def load_sessions():
    out = []
    folder = os.path.join(CONFIG, 'sessions')
    try:
        names = os.listdir(folder)
    except OSError:
        return out
    for name in names:
        if not name.endswith('.json'):
            continue
        try:
            with open(os.path.join(folder, name)) as f:
                s = json.load(f)
            pid = int(s['pid'])
        except (OSError, ValueError, KeyError, TypeError):
            continue
        if s.get('kind', 'interactive') != 'interactive' or not alive(pid):
            continue
        out.append({'pid': pid, 'shell': parent(pid), 'name': s.get('name', ''), 'id': s.get('sessionId', ''),
                    'cwd': s.get('cwd', ''), 'status': s.get('status', '')})
    return out


def load_terminals():
    """[{name, shell}] from every VS Code window whose extension is still running."""
    out = []
    try:
        names = os.listdir(CACHE)
    except OSError:
        return out
    for name in names:
        if not (name.startswith('terminals-') and name.endswith('.json')):
            continue
        try:
            writer = int(name[len('terminals-'):-len('.json')])
        except ValueError:
            continue
        if not alive(writer):
            continue
        try:
            with open(os.path.join(CACHE, name)) as f:
                for t in json.load(f):
                    out.append({'name': str(t.get('name', '')), 'shell': int(t.get('shellPid') or 0)})
        except (OSError, ValueError, TypeError, AttributeError):
            continue
    return out


def norm(text):
    return ''.join(ch for ch in text.lower() if ch.isalnum())


def resolve(target, sessions, terminals, me):
    """('ok', session) | ('ambiguous', [sessions]) | ('no-session', tab) | ('self', None) | ('no-match', None)."""
    t = target.strip()
    n = norm(t)
    if not n:
        return 'no-match', None
    mine = [s for s in sessions if s['pid'] == me]
    others = [s for s in sessions if s['pid'] != me]
    tabs = {term['shell']: term['name'] for term in terminals}

    def by(test):
        return [s for s in others if test(s)], [s for s in mine if test(s)]

    levels = [
        lambda s: norm(s['name']) == n or s['id'] == t or (len(t) >= 6 and s['id'].startswith(t)) or str(s['pid']) == t,
        lambda s: norm(s['name'].rsplit('-', 1)[-1]) == n,
        lambda s: norm(tabs.get(s['shell'], '')) == n,
        lambda s: norm(os.path.basename(s['cwd'])) == n,
        lambda s: n in norm(os.path.basename(s['cwd'])) or n in norm(s['name']),
    ]
    for i, test in enumerate(levels):
        found, own = by(test)
        if i == 2 and not found and not own:
            # A tab of that name with no Claude Code session in it.
            for term in terminals:
                if norm(term['name']) == n and not any(s['shell'] == term['shell'] for s in sessions):
                    return 'no-session', term['name']
        if len(found) == 1:
            return 'ok', found[0]
        if len(found) > 1:
            return 'ambiguous', found
        if own:
            return 'self', None
    return 'no-match', None


def my_session(sessions):
    chain = ancestors(os.getpid())
    for s in sessions:
        if s['pid'] in chain:
            return s['pid']
    return 0


def describe(s, terminals):
    tab = next((t['name'] for t in terminals if t['shell'] == s['shell']), '')
    project = os.path.basename(s['cwd'])
    return f"{s['name']}\t{s['status'] or '?'}\t{project}\ttab: {tab or '-'}\t{topic(s['cwd'], s['id']) or '-'}"


DEFAULT_TAB_NAMES = {'bash', 'zsh', 'sh', 'fish', 'dash', 'pwsh', 'powershell', ''}


def empty_tabs(sessions, terminals):
    """Named terminal tabs with no Claude Code session in them; tabs still named after their shell are left out."""
    busy = {s['shell'] for s in sessions}
    return sorted({t['name'] for t in terminals if t['shell'] not in busy and t['name'].strip().lower() not in DEFAULT_TAB_NAMES})


def cmd_sessions():
    sessions, terminals = load_sessions(), load_terminals()
    me = my_session(sessions)
    for s in sorted(sessions, key=lambda s: s['name']):
        if s['pid'] != me:
            print(describe(s, terminals))
    for name in empty_tabs(sessions, terminals):
        print(f"-\tno-session\t-\ttab: {name}\t-")
    return 0


def cmd_teleport(target):
    sessions, terminals = load_sessions(), load_terminals()
    me = my_session(sessions)
    kind, found = resolve(target, sessions, terminals, me)
    if kind == 'ambiguous':
        print('ambiguous ' + ' '.join(s['name'] for s in found))
        for s in found:
            print('  ' + describe(s, terminals))
        return 2
    if kind == 'no-session':
        print(f'no-session {found}: that tab runs no Claude Code session')
        return 3
    if kind == 'self':
        print('self: that is this session')
        return 4
    if kind == 'no-match':
        print(f'no-match: no session matches "{target}"')
        return 4
    s = found
    if s['status'] and s['status'] != 'idle':
        print(f"busy {s['name']}: the session is {s['status']}")
        return 4
    if not any(t['shell'] == s['shell'] for t in terminals):
        print(f"no-terminal {s['name']}: its terminal is not in a VS Code window with the extension")
        return 4
    os.makedirs(CACHE, exist_ok=True)
    try:
        os.unlink(RESULT)
    except OSError:
        pass
    tmp = REQUEST + '.tmp'
    with open(tmp, 'w') as f:
        json.dump({'shellPid': s['shell'], 'time': time.time()}, f)
    os.replace(tmp, REQUEST)
    deadline = time.time() + RESULT_WAIT
    while time.time() < deadline:
        try:
            with open(RESULT) as f:
                result = json.load(f)
            if result.get('shellPid') == s['shell']:
                if result.get('status') == 'sent':
                    print(f"sent {s['name']}")
                    return 0
                print(f"failed {s['name']}: {result.get('reason', 'the extension refused')}")
                return 4
        except (OSError, ValueError):
            pass
        time.sleep(0.1)
    try:
        os.unlink(REQUEST)
    except OSError:
        pass
    print('no-extension: the VS Code extension did not answer')
    return 4


def cmd_arrived():
    try:
        with open(RESULT) as f:
            result = json.load(f)
    except (OSError, ValueError):
        return 1
    if result.get('status') != 'sent' or time.time() - float(result.get('time', 0)) > ARRIVAL_MAX_AGE:
        return 1
    if int(result.get('shellPid') or 0) not in ancestors(os.getpid()):
        return 1
    os.unlink(RESULT)  # an arrival counts once
    return 0


def main(argv):
    if len(argv) >= 2 and argv[1] == 'sessions':
        return cmd_sessions()
    if len(argv) >= 3 and argv[1] == 'teleport':
        return cmd_teleport(' '.join(argv[2:]))
    if len(argv) >= 2 and argv[1] == 'arrived':
        return cmd_arrived()
    print(__doc__.strip())
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv))
