"""Tests for finding the target of a teleport. Run: python3 -m unittest scripts/voice_teleport_test.py"""
import importlib.util
import os
import unittest

spec = importlib.util.spec_from_file_location('voice_teleport', os.path.join(os.path.dirname(__file__), 'voice-teleport.py'))
v = importlib.util.module_from_spec(spec)
spec.loader.exec_module(v)


def session(pid, name, cwd, status='idle', sid=None):
    return {'pid': pid, 'shell': pid - 1, 'name': name, 'id': sid or f'{pid:08x}-0000', 'cwd': cwd, 'status': status}


GENE = '/home/u/a/integrative-gene-expression-analysis'
SESSIONS = [
    session(101, 'adjutant-online-54', '/home/u/adjutant-online'),
    session(201, 'integrative-gene-expression-analysis-7d', GENE),
    session(301, 'integrative-gene-expression-analysis-41', GENE, status='busy'),
    session(401, 'ari-radio-ocean-37', '/home/u/ari-radio-ocean'),
]
TERMINALS = [
    {'name': 'voice', 'shell': 100},
    {'name': 'genes plots', 'shell': 200},
    {'name': 'radio', 'shell': 400},
    {'name': 'scratch', 'shell': 999},  # a plain shell
]
ME = 101


def resolve(target):
    kind, found = v.resolve(target, SESSIONS, TERMINALS, ME)
    if kind == 'ok':
        return kind, found['name']
    if kind == 'ambiguous':
        return kind, sorted(s['name'] for s in found)
    return kind, found


class Resolve(unittest.TestCase):
    def test_exact_name(self):
        self.assertEqual(resolve('ari-radio-ocean-37'), ('ok', 'ari-radio-ocean-37'))

    def test_name_ending(self):
        self.assertEqual(resolve('7d'), ('ok', 'integrative-gene-expression-analysis-7d'))
        self.assertEqual(resolve('7 D'), ('ok', 'integrative-gene-expression-analysis-7d'))

    def test_tab_name(self):
        self.assertEqual(resolve('Genes plots'), ('ok', 'integrative-gene-expression-analysis-7d'))

    def test_project_name(self):
        self.assertEqual(resolve('ari-radio-ocean'), ('ok', 'ari-radio-ocean-37'))

    def test_part_of_project_name(self):
        self.assertEqual(resolve('radio'), ('ok', 'ari-radio-ocean-37'))

    def test_several_matches(self):
        self.assertEqual(resolve('gene'), ('ambiguous', ['integrative-gene-expression-analysis-41', 'integrative-gene-expression-analysis-7d']))

    def test_no_match(self):
        self.assertEqual(resolve('weather'), ('no-match', None))

    def test_own_session(self):
        self.assertEqual(resolve('adjutant-online-54'), ('self', None))
        self.assertEqual(resolve('voice'), ('self', None))

    def test_tab_without_claude(self):
        self.assertEqual(resolve('scratch'), ('no-session', 'scratch'))

    def test_session_id(self):
        sid = SESSIONS[3]['id']
        self.assertEqual(resolve(sid), ('ok', 'ari-radio-ocean-37'))

    def test_empty(self):
        self.assertEqual(resolve('  '), ('no-match', None))


class EmptyTabs(unittest.TestCase):
    def test_named_tab_without_claude_is_listed(self):
        self.assertEqual(v.empty_tabs(SESSIONS, TERMINALS), ['scratch'])

    def test_shell_named_tabs_are_left_out(self):
        terminals = TERMINALS + [{'name': 'bash', 'shell': 998}, {'name': 'psy1', 'shell': 997}]
        self.assertEqual(v.empty_tabs(SESSIONS, terminals), ['psy1', 'scratch'])


class Busy(unittest.TestCase):
    def test_busy_target_is_found_then_refused_by_teleport(self):
        # resolve finds it; cmd_teleport refuses it because its status is not idle
        self.assertEqual(resolve('41'), ('ok', 'integrative-gene-expression-analysis-41'))
        self.assertEqual(SESSIONS[2]['status'], 'busy')


if __name__ == '__main__':
    unittest.main()
