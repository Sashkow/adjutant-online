"""Tests for voice.sh open-session. Run: python3 -m unittest scripts/voice_open_session_test.py"""
import importlib.util
import io
import json
import os
import subprocess
import tempfile
import threading
import time
import unittest
from contextlib import redirect_stdout
from unittest import mock

spec = importlib.util.spec_from_file_location('voice_open_session', os.path.join(os.path.dirname(__file__), 'voice-open-session.py'))
o = importlib.util.module_from_spec(spec)
spec.loader.exec_module(o)


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = os.path.realpath(self.tmp.name)
        self.cache = os.path.join(self.home, 'cache')
        os.makedirs(self.cache)
        self.repo = os.path.join(self.home, 'proj')
        os.makedirs(self.repo)
        subprocess.run(['git', 'init', '-q', self.repo], check=True)
        patches = [
            mock.patch.dict(os.environ, {'HOME': self.home}),
            mock.patch.object(o, 'CACHE', self.cache),
            mock.patch.object(o, 'REQUEST', os.path.join(self.cache, 'open-request.json')),
            mock.patch.object(o, 'RESULT', os.path.join(self.cache, 'open-result.json')),
            mock.patch.object(o, 'CLAIM_WAIT', 0.5),
            mock.patch.object(o, 'NEW_WINDOW_WAIT', 0.5),
        ]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.addCleanup(self.tmp.cleanup)

    def run_main(self, *args):
        out = io.StringIO()
        with redirect_stdout(out):
            code = o.main(['voice-open-session.py', *args])
        return code, out.getvalue().strip()

    def window(self, folders, focused=0.0, pid=None):
        pid = pid or os.getpid()
        with open(os.path.join(self.cache, f'window-{pid}.json'), 'w') as f:
            json.dump({'folders': folders, 'focusedAt': focused}, f)

    def fake_extension(self, status='started', shell=4242, delay=0.1):
        """Answers the next request as the extension would."""
        def answer():
            deadline = time.time() + 3
            while time.time() < deadline:
                try:
                    with open(o.REQUEST) as f:
                        req = json.load(f)
                    os.unlink(o.REQUEST)
                    time.sleep(delay)
                    with open(o.RESULT, 'w') as f:
                        json.dump({'id': req['id'], 'status': status, 'shellPid': shell, 'reason': 'nope'}, f)
                    self.request = req
                    return
                except (OSError, ValueError):
                    time.sleep(0.02)
        t = threading.Thread(target=answer)
        t.start()
        self.addCleanup(t.join)


class Paths(Base):
    def test_repo_top_folder(self):
        self.assertEqual(o.check_repo(self.repo), self.repo)

    def test_subfolder_refused(self):
        sub = os.path.join(self.repo, 'src')
        os.makedirs(sub)
        self.assertIsNone(o.check_repo(sub))

    def test_not_a_repo(self):
        plain = os.path.join(self.home, 'Downloads')
        os.makedirs(plain)
        code, out = self.run_main(plain)
        self.assertEqual(code, 2)
        self.assertTrue(out.startswith('bad-path'))

    def test_outside_home(self):
        self.assertIsNone(o.check_repo('/tmp'))

    def test_missing(self):
        self.assertIsNone(o.check_repo(os.path.join(self.home, 'nope')))


class Args(unittest.TestCase):
    def test_defaults(self):
        self.assertEqual(o.parse_args(['r']), ('r', 'claude', 30, {}))

    def test_tab_and_wait(self):
        self.assertEqual(o.parse_args(['r', 'gene work', '--wait', '90']), ('r', 'gene work', 90.0, {}))

    def test_bad(self):
        self.assertIsNone(o.parse_args([]))
        self.assertIsNone(o.parse_args(['r', '--wait', 'x']))


class Mode(unittest.TestCase):
    def test_latest_mode(self):
        with tempfile.NamedTemporaryFile('w', suffix='.jsonl', delete=False) as f:
            f.write('{"permissionMode":"manual"}\n{"x":1}\n{"permissionMode":"auto"}\n')
        self.addCleanup(os.unlink, f.name)
        self.assertEqual(o.last_mode(f.name), 'auto')

    def test_no_transcript(self):
        self.assertEqual(o.last_mode('/nonexistent.jsonl'), '')


class Opening(Base):
    def test_open_window_gets_the_tab(self):
        self.window([self.repo])
        self.fake_extension(shell=4242)
        new = {'pid': 9, 'shell': 4242, 'name': 'proj-ab', 'id': 'x', 'cwd': self.repo, 'status': 'idle'}
        calls = iter([[], [new]])
        with mock.patch.object(o.vt, 'load_sessions', side_effect=lambda: next(calls, [new])), \
             mock.patch.object(o, 'caller_mode', return_value='auto'), \
             mock.patch.object(o, 'open_window') as popen:
            code, out = self.run_main(self.repo, 'work')
        self.assertEqual((code, out), (0, 'opened proj-ab'))
        popen.assert_not_called()
        self.assertEqual((self.request['tab'], self.request['mode'], self.request['repo']), ('work', 'auto', self.repo))

    def test_no_window_opens_one(self):
        self.fake_extension(delay=0.2)
        new = {'pid': 9, 'shell': 4242, 'name': 'proj-cd', 'id': 'x', 'cwd': self.repo, 'status': 'idle'}
        calls = iter([[]])
        with mock.patch.object(o.vt, 'load_sessions', side_effect=lambda: next(calls, [new])), \
             mock.patch.object(o.shutil, 'which', return_value='/usr/bin/code'), \
             mock.patch.object(o, 'open_window') as popen:
            code, out = self.run_main(self.repo)
        self.assertEqual((code, out), (0, 'opened proj-cd'))
        self.assertEqual(popen.call_args[0], ('/usr/bin/code', self.repo))
        self.assertEqual(self.request['validFor'], o.NEW_WINDOW_VALIDITY)

    def test_no_code_command(self):
        with mock.patch.object(o.vt, 'load_sessions', return_value=[]), \
             mock.patch.object(o.shutil, 'which', return_value=None):
            code, out = self.run_main(self.repo)
        self.assertEqual(code, 3)
        self.assertTrue(out.startswith('no-vscode'))
        self.assertFalse(os.path.exists(o.REQUEST))

    def test_timeout(self):
        self.window([self.repo])
        self.fake_extension()
        with mock.patch.object(o.vt, 'load_sessions', return_value=[]):
            code, out = self.run_main(self.repo, '--wait', '1')
        self.assertEqual(code, 4)
        self.assertTrue(out.startswith('timeout claude'))

    def test_extension_failed(self):
        self.window([self.repo])
        self.fake_extension(status='failed')
        with mock.patch.object(o.vt, 'load_sessions', return_value=[]):
            code, out = self.run_main(self.repo)
        self.assertEqual((code, out), (4, 'failed nope'))

    def test_existing_session_is_not_taken_for_the_new_one(self):
        self.window([self.repo])
        self.fake_extension(shell=4242)
        old = {'pid': 5, 'shell': 50, 'name': 'proj-old', 'id': 'y', 'cwd': self.repo, 'status': 'idle'}
        with mock.patch.object(o.vt, 'load_sessions', return_value=[old]):
            code, out = self.run_main(self.repo, '--wait', '1')
        self.assertEqual(code, 4)


class Placement(Base):
    WS = None

    def ws_window(self, folders, pid=None):
        self.WS = os.path.join(self.home, 'cc.code-workspace')
        open(self.WS, 'w').close()
        pid = pid or os.getpid()
        with open(os.path.join(self.cache, f'window-{pid}.json'), 'w') as f:
            json.dump({'folders': folders, 'workspaceFile': self.WS, 'focusedAt': 0}, f)

    def test_parse(self):
        self.assertEqual(o.parse_args(['r', '--window', 'w', '--group', 'right'])[3], {'window': 'w', 'group': 'right'})
        self.assertEqual(o.parse_args(['r', 't', '--after', 'main-4a'])[3], {'after': 'main-4a'})
        self.assertIsNone(o.parse_args(['r', '--after', 'a', '--group', 'right']))  # exclusive
        self.assertIsNone(o.parse_args(['r', '--group', 'up']))
        self.assertIsNone(o.parse_args(['r', '--window']))

    def test_window_matches(self):
        ws = os.path.join(self.home, 'a.code-workspace')
        self.assertTrue(o.window_matches({'workspaceFile': ws, 'folders': [self.repo]}, ws))
        self.assertFalse(o.window_matches({'workspaceFile': ws, 'folders': [self.repo]}, self.repo))
        self.assertTrue(o.window_matches({'workspaceFile': '', 'folders': [self.repo]}, self.repo))
        self.assertFalse(o.window_matches({'workspaceFile': '', 'folders': [self.repo, self.home]}, self.repo))

    def test_named_window_takes_it_even_without_the_folder(self):
        self.ws_window([self.home + '/other'])
        self.fake_extension(shell=4242)
        new = {'pid': 9, 'shell': 4242, 'name': 'proj-ab', 'id': 'x', 'cwd': self.repo, 'status': 'idle'}
        calls = iter([[]])
        with mock.patch.object(o.vt, 'load_sessions', side_effect=lambda: next(calls, [new])), \
             mock.patch.object(o, 'open_window') as popen:
            code, out = self.run_main(self.repo, 'hoop length', '--window', self.WS, '--group', 'right')
        self.assertEqual((code, out), (0, 'opened proj-ab'))
        popen.assert_not_called()
        self.assertEqual((self.request['window'], self.request['group']), (self.WS, 'right'))

    def test_no_window(self):
        self.window([self.repo])  # the repository's own window does not count
        with mock.patch.object(o.vt, 'load_sessions', return_value=[]), \
             mock.patch.object(o, 'open_window') as popen:
            code, out = self.run_main(self.repo, '--window', os.path.join(self.home, 'none.code-workspace'))
        self.assertEqual(code, 3)
        self.assertTrue(out.startswith('no-window'))
        popen.assert_not_called()
        self.assertFalse(os.path.exists(o.REQUEST))

    def test_after_resolves_to_the_shell_and_reports_unplaced(self):
        self.ws_window([self.repo])
        main = {'pid': 7, 'shell': 70, 'name': 'terran-command-center-4a', 'id': 'm', 'cwd': self.home, 'status': 'idle'}
        new = {'pid': 9, 'shell': 4242, 'name': 'proj-ab', 'id': 'x', 'cwd': self.repo, 'status': 'idle'}
        def answer():
            deadline = time.time() + 3
            while time.time() < deadline:
                try:
                    with open(o.REQUEST) as f:
                        req = json.load(f)
                    os.unlink(o.REQUEST)
                    with open(o.RESULT, 'w') as f:
                        json.dump({'id': req['id'], 'status': 'started', 'shellPid': 4242, 'placed': False}, f)
                    self.request = req
                    return
                except (OSError, ValueError):
                    time.sleep(0.02)
        t = threading.Thread(target=answer)
        t.start()
        self.addCleanup(t.join)
        calls = iter([[main]])
        with mock.patch.object(o.vt, 'load_sessions', side_effect=lambda: next(calls, [main, new])), \
             mock.patch.object(o.vt, 'my_session', return_value=7):
            code, out = self.run_main(self.repo, '--window', self.WS, '--after', 'terran-command-center-4a')
        self.assertEqual((code, out), (0, 'opened proj-ab unplaced'))
        self.assertEqual(self.request['afterShell'], 70)


if __name__ == '__main__':
    unittest.main()
