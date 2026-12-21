"""Tests for voice.sh close-session and move-session. Run: python3 -m unittest scripts/voice_session_tabs_test.py"""
import io
import importlib.util
import json
import os
import tempfile
import threading
import time
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('voice_session_tabs', os.path.join(os.path.dirname(__file__), 'voice-session-tabs.py'))
t = importlib.util.module_from_spec(spec)
spec.loader.exec_module(t)
op = t.op

SID = '0f3c2a1e-1111-4222-8333-944455556666'


def session(pid, name, shell, sid=SID, cwd='/w/proj', status='idle'):
    return {'pid': pid, 'shell': shell, 'name': name, 'id': sid, 'cwd': cwd, 'status': status}


class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.cache = os.path.realpath(self.tmp.name)
        self.ws = os.path.join(self.cache, 'cc.code-workspace')
        patches = [
            mock.patch.object(t, 'CACHE', self.cache),
            mock.patch.object(t, 'TAB_REQUEST', os.path.join(self.cache, 'tab-request.json')),
            mock.patch.object(t, 'TAB_RESULT', os.path.join(self.cache, 'tab-result.json')),
            mock.patch.object(t, 'TAB_WAIT', 0.5),
            mock.patch.object(t, 'EXIT_WAIT', 0.3),
            mock.patch.object(op, 'CACHE', self.cache),
            mock.patch.object(op, 'REQUEST', os.path.join(self.cache, 'open-request.json')),
            mock.patch.object(op, 'RESULT', os.path.join(self.cache, 'open-result.json')),
            mock.patch.object(op, 'CLAIM_WAIT', 0.5),
            mock.patch.object(t.vt, 'my_session', return_value=1),
            mock.patch.object(t, 'voice_holder', return_value=0),
            mock.patch.object(t, 'tab_name', return_value='hoop length'),
            mock.patch.object(t, 'session_mode', return_value='auto'),
            mock.patch.object(t, 'resumable', return_value=True),
            mock.patch.object(t.os.path, 'isdir', return_value=True),
        ]
        for p in patches:
            p.start()
            self.addCleanup(p.stop)
        self.dead = set()
        p = mock.patch.object(t.vt, 'alive', side_effect=lambda pid: pid not in self.dead)
        p.start()
        self.addCleanup(p.stop)
        self.seen = {}

    def terminals(self, window_pid, shells):
        with open(os.path.join(self.cache, f'terminals-{window_pid}.json'), 'w') as f:
            json.dump([{'name': 'x', 'shellPid': s} for s in shells], f)

    def window(self, window_pid, workspace=True):
        with open(os.path.join(self.cache, f'window-{window_pid}.json'), 'w') as f:
            json.dump({'folders': ['/w/proj'], 'workspaceFile': self.ws if workspace else '', 'focusedAt': 0}, f)

    def answer(self, file, result_file, reply, key):
        """Answers the next request in `file` as the extension would; reply(request) gives the result or None."""
        def run():
            deadline = time.time() + 3
            while time.time() < deadline:
                try:
                    with open(file) as f:
                        req = json.load(f)
                    os.unlink(file)
                except (OSError, ValueError):
                    time.sleep(0.02)
                    continue
                self.seen[key] = req
                res = reply(req)
                if res is not None:
                    with open(result_file, 'w') as f:
                        json.dump({'id': req['id'], **res}, f)
                return
        th = threading.Thread(target=run)
        th.start()
        self.addCleanup(th.join)

    def tab_ext(self, reply):
        self.answer(t.TAB_REQUEST, t.TAB_RESULT, reply, 'tab')

    def open_ext(self, reply):
        self.answer(op.REQUEST, op.RESULT, reply, 'open')


class Close(Base):
    def test_closed(self):
        s = session(5, 'adjutant-online-7c', 50)
        self.terminals(100, [50])
        def reply(req):
            self.dead.add(5)
            return {'status': 'closed'}
        self.tab_ext(reply)
        with mock.patch.object(t.vt, 'load_sessions', return_value=[s]):
            self.assertEqual(t.cmd_close('adjutant-online-7c'), ('closed adjutant-online-7c', 0))
        self.assertEqual((self.seen['tab']['action'], self.seen['tab']['shellPid']), ('close', 50))

    def test_unknown_and_no_fuzzy_match(self):
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'adjutant-online-7c', 50)]):
            self.assertEqual(t.cmd_close('adjutant')[1], 2)
            self.assertTrue(t.cmd_close('adjutant')[0].startswith('unknown'))

    def test_refused_self(self):
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(1, 'me-1a', 10)]):
            self.assertEqual(t.cmd_close('me-1a')[0].split(':')[0], 'refused self')

    def test_refused_voice(self):
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a-7c', 50)]), \
             mock.patch.object(t, 'voice_holder', return_value=5):
            self.assertEqual(t.cmd_close('a-7c')[0].split(':')[0], 'refused voice')

    def test_no_vscode(self):
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a-7c', 50)]):
            line, code = t.cmd_close('a-7c')
        self.assertEqual((line.split(':')[0], code), ('no-vscode', 3))

    def test_timeout(self):
        self.terminals(100, [50])
        self.tab_ext(lambda req: {'status': 'closed'})
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a-7c', 50)]):
            line, code = t.cmd_close('a-7c')
        self.assertEqual((line.split(':')[0], code), ('timeout a-7c', 4))


class Move(Base):
    place = None

    def setUp(self):
        super().setUp()
        self.place = {'window': self.ws, 'group': 'right'}

    def test_refusals_change_nothing(self):
        for s, holder, want in [(session(1, 'me', 10), 0, 'refused self'),
                                (session(5, 'a', 50), 5, 'refused voice'),
                                (session(5, 'a', 50, status='busy'), 0, 'refused busy')]:
            with mock.patch.object(t.vt, 'load_sessions', return_value=[s]), \
                 mock.patch.object(t, 'voice_holder', return_value=holder):
                line, code = t.cmd_move(s['name'], self.place, 1)
            self.assertEqual((line.split(':')[0], code), (want, 2))
        self.assertNotIn('tab', self.seen)

    def test_no_window(self):
        self.window(200, workspace=False)
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a', 50)]):
            line, code = t.cmd_move('a', self.place, 1)
        self.assertEqual((line.split(' ')[0], code), ('no-window', 3))

    def test_already_there_is_placed(self):
        self.window(200)
        self.terminals(200, [50])
        self.tab_ext(lambda req: {'status': 'placed', 'placed': True})
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a-2b', 50)]):
            self.assertEqual(t.cmd_move('a-2b', self.place, 1), ('moved a-2b', 0))
        self.assertEqual((self.seen['tab']['action'], self.seen['tab']['group']), ('place', 'right'))

    def test_already_there_but_not_placed_says_so(self):
        self.window(200)
        self.terminals(200, [50])
        self.tab_ext(lambda req: {'status': 'placed', 'placed': False, 'reason': 'the tab did not reach the right group'})
        err = io.StringIO()
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'a-2b', 50)]), mock.patch('sys.stderr', err):
            self.assertEqual(t.cmd_move('a-2b', self.place, 1), ('moved a-2b unplaced', 0))
        self.assertIn('unplaced: the tab did not reach the right group', err.getvalue())

    def test_moved_by_resume(self):
        self.window(200)
        self.terminals(100, [50])  # its terminal is in another window
        old = session(5, 'ari-ose-lab-2b', 50)
        new = session(9, 'ari-ose-lab-2b', 90)
        state = {'closed': False}
        def close(req):
            self.dead.add(5)
            state['closed'] = True
            return {'status': 'closed'}
        self.tab_ext(close)
        self.open_ext(lambda req: {'status': 'started', 'shellPid': 90})
        with mock.patch.object(t.vt, 'load_sessions', side_effect=lambda: [new] if state['closed'] and 'open' in self.seen else ([] if state['closed'] else [old])):
            self.assertEqual(t.cmd_move('ari-ose-lab-2b', self.place, 2), ('moved ari-ose-lab-2b', 0))
        req = self.seen['open']
        self.assertEqual((req['resume'], req['repo'], req['window'], req['group'], req['mode'], req['tab']),
                         (SID, '/w/proj', self.ws, 'right', 'auto', 'hoop length'))

    def test_new_id_is_reported(self):
        self.window(200)
        self.terminals(100, [50])
        other = 'aaaaaaaa-1111-4222-8333-944455556666'
        state = {'closed': False}
        def close(req):
            self.dead.add(5)
            state['closed'] = True
            return {'status': 'closed'}
        self.tab_ext(close)
        self.open_ext(lambda req: {'status': 'started', 'shellPid': 90})
        with mock.patch.object(t.vt, 'load_sessions', side_effect=lambda: [session(9, 'b-2b', 90, sid=other)] if 'open' in self.seen else ([] if state['closed'] else [session(5, 'b-2b', 50)])):
            self.assertEqual(t.cmd_move('b-2b', self.place, 2), (f'moved b-2b {other}', 0))

    def test_failed_resume(self):
        self.window(200)
        self.terminals(100, [50])
        state = {'closed': False}
        def close(req):
            self.dead.add(5)
            state['closed'] = True
            return {'status': 'closed'}
        self.tab_ext(close)
        self.open_ext(lambda req: {'status': 'started', 'shellPid': 90})
        with mock.patch.object(t.vt, 'load_sessions', side_effect=lambda: [] if state['closed'] else [session(5, 'c-2b', 50)]):
            self.assertEqual(t.cmd_move('c-2b', self.place, 1), (f'failed resume {SID} /w/proj', 4))

    def test_no_conversation_starts_fresh(self):
        self.window(200)
        self.terminals(100, [50])
        other = 'bbbbbbbb-1111-4222-8333-944455556666'
        state = {'closed': False}
        def close(req):
            self.dead.add(5)
            state['closed'] = True
            return {'status': 'closed'}
        self.tab_ext(close)
        self.open_ext(lambda req: {'status': 'started', 'shellPid': 90})
        with mock.patch.object(t, 'resumable', return_value=False), \
             mock.patch.object(t.vt, 'load_sessions', side_effect=lambda: [session(9, 'e-92', 90, sid=other)] if 'open' in self.seen else ([] if state['closed'] else [session(5, 'e-92', 50)])):
            self.assertEqual(t.cmd_move('e-92', self.place, 2), (f'moved e-92 {other}', 0))
        self.assertNotIn('resume', self.seen['open'])

    def test_missing_folder_changes_nothing(self):
        self.window(200)
        self.terminals(100, [50])
        with mock.patch.object(t.os.path, 'isdir', return_value=False), \
             mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'f', 50)]):
            line, code = t.cmd_move('f', self.place, 1)
        self.assertEqual(code, 4)
        self.assertNotIn('tab', self.seen)

    def test_bad_id_is_not_resumed(self):
        self.window(200)
        self.terminals(100, [50])
        with mock.patch.object(t.vt, 'load_sessions', return_value=[session(5, 'd', 50, sid='x; rm -rf ~')]):
            line, code = t.cmd_move('d', self.place, 1)
        self.assertEqual(code, 4)
        self.assertNotIn('tab', self.seen)


class Resumable(unittest.TestCase):
    def test_transcript(self):
        with tempfile.TemporaryDirectory() as d, mock.patch.object(t.vt, 'CONFIG', d):
            s = session(5, 'g', 50, cwd='/home/u/my_repo.x')
            folder = os.path.join(d, 'projects', '-home-u-my-repo-x')
            self.assertEqual(t.transcript(s), os.path.join(folder, SID + '.jsonl'))
            self.assertFalse(t.resumable(s))  # never had a prompt: no file
            os.makedirs(folder)
            with open(t.transcript(s), 'w') as f:
                f.write('{"type":"permission-mode","permissionMode":"auto"}\n')
            self.assertFalse(t.resumable(s))  # metadata only
            with open(t.transcript(s), 'a') as f:
                f.write('{"type":"user","message":{}}\n')
            self.assertTrue(t.resumable(s))


class Args(unittest.TestCase):
    def test_move_needs_window(self):
        with mock.patch.object(t, 'cmd_move', return_value=('moved a', 0)) as move, mock.patch('builtins.print'):
            self.assertEqual(t.main(['x', 'move', 'a', '--group', 'right']), 2)
            move.assert_not_called()
            t.main(['x', 'move', 'a', '--window', 'w', '--wait', '5'])
            move.assert_called_once_with('a', {'window': 'w'}, 5.0)


if __name__ == '__main__':
    unittest.main()
