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


class TerminalNames(unittest.TestCase):
    def test_no_break_spaces_read_as_spaces(self):
        import json, tempfile
        from unittest import mock
        with tempfile.TemporaryDirectory() as d:
            with open(os.path.join(d, f'terminals-{os.getpid()}.json'), 'w') as f:
                json.dump([{'name': 'tab\u00a0triggers', 'shellPid': 7}], f)
            with mock.patch.object(v, 'CACHE', d):
                self.assertEqual(v.load_terminals(), [{'name': 'tab triggers', 'shell': 7}])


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


# ---- The spoken sender (change announced-sender-name) ----

PROJECTS = {'ari-anatomy': 'anatomy', 'ari-gym': 'ari gym', 'ari-3d-mesh': 'mesh', 'adjutant-online': 'adjutant',
            'terran-command-center': 'command center', 'integrative-gene-expression-analysis': 'gene'}


def names(*rows):
    """rows: (name, folder, tab, topic) -> {session name: spoken name}."""
    sessions, terminals, topics = [], [], {}
    for i, (name, folder, tab, topic) in enumerate(rows):
        pid = 1000 + 10 * i + 1
        sessions.append(session(pid, name, f'/home/u/{folder}'))
        terminals.append({'name': tab, 'shell': pid - 1})
        topics[pid] = topic
    spoken = v.spoken_names(sessions, terminals, PROJECTS, topics)
    return {s['name']: spoken[s['pid']] for s in sessions}


class Sender(unittest.TestCase):
    def test_named_tab_alone(self):
        self.assertEqual(names(('Game commit', 'ari-repos-as-buildings', 'game owner', 'Game commit'))['Game commit'], 'game owner')

    def test_session_name_not_used(self):
        got = names(('adjutant-online-8a', 'adjutant-online', 'report check', ''),
                    ('adjutant-online-8d', 'adjutant-online', 'outcome lines', ''))
        self.assertEqual(got, {'adjutant-online-8a': 'report check', 'adjutant-online-8d': 'outcome lines'})

    def test_same_tab_two_projects(self):
        got = names(('ari-anatomy-e8', 'ari-anatomy', 'pole bending', ''), ('ari-gym-11', 'ari-gym', 'pole bending', ''))
        self.assertEqual(got, {'ari-anatomy-e8': 'anatomy, pole bending', 'ari-gym-11': 'ari gym, pole bending'})

    def test_similar_tabs(self):
        got = names(('ari-gym-11', 'ari-gym', 'name check', ''), ('ari-anatomy-e8', 'ari-anatomy', 'name checks', ''))
        self.assertEqual(got, {'ari-gym-11': 'ari gym, name check', 'ari-anatomy-e8': 'anatomy, name checks'})

    def test_similarity(self):
        for a, b in [('check', 'checks'), ('report check', 'a report check'), ('pole bending', 'pole binding')]:
            self.assertTrue(v.similar(a, b), (a, b))
        for a, b in [('report check', 'outcome lines'), ('tab', 'tap'), ('game owner', 'gene owner plots')]:
            self.assertFalse(v.similar(a, b), (a, b))

    def test_generic_tab(self):
        self.assertEqual(names(('ari-gym-11', 'ari-gym', 'tests', ''))['ari-gym-11'], 'ari gym, tests')
        self.assertEqual(names(('adjutant-online-9f', 'adjutant-online', 'apply:', ''))['adjutant-online-9f'], 'adjutant, apply')

    def test_short_project_name(self):
        gene = 'integrative-gene-expression-analysis'
        got = names((f'{gene}-7d', gene, 'plots', ''), ('ari-gym-11', 'ari-gym', 'plots', ''))
        self.assertEqual(got[f'{gene}-7d'], 'gene, plots')

    def test_tab_repeats_project(self):
        got = names(('ari-anatomy-e8', 'ari-anatomy', 'ari anatomy poles', ''), ('ari-gym-11', 'ari-gym', 'poles', ''))
        self.assertEqual(got['ari-anatomy-e8'], 'anatomy, poles')

    def test_default_tab_with_topic(self):
        got = names(('comm-and-scv-tabs OpenSpec tasks', 'terran-command-center', 'claude', 'comm-and-scv-tabs OpenSpec tasks'))
        self.assertEqual(got['comm-and-scv-tabs OpenSpec tasks'], 'command center, comm and scv tabs')

    def test_default_tab_without_topic(self):
        self.assertEqual(names(('ari-3d-mesh-2a', 'ari-3d-mesh', 'claude', ''))['ari-3d-mesh-2a'], 'mesh')
        self.assertEqual(names(('coordinator-db', 'coordinator', '-', ''))['coordinator-db'], 'coordinator')

    def test_two_unnamed_in_one_project(self):
        got = names(('ari-anatomy-6b', 'ari-anatomy', 'claude', ''), ('ari-anatomy-9c', 'ari-anatomy', 'bash', ''))
        self.assertEqual(got, {'ari-anatomy-6b': 'anatomy, six B', 'ari-anatomy-9c': 'anatomy, nine C'})

    def test_named_beside_unnamed(self):
        got = names(('ari-anatomy-e8', 'ari-anatomy', 'pole bending', ''), ('ari-anatomy-6b', 'ari-anatomy', 'claude', ''))
        self.assertEqual(got, {'ari-anatomy-e8': 'pole bending', 'ari-anatomy-6b': 'anatomy'})

    def test_project_plus_short_word_is_not_the_project(self):
        got = names(('adjutant-online-48', 'adjutant-online', 'tab', ''), ('main', 'adjutant-online', 'claude', ''))
        self.assertEqual(got, {'adjutant-online-48': 'adjutant, tab', 'main': 'adjutant'})

    def test_line(self):
        sessions = [session(1638690, 'adjutant-online-11', '/home/u/adjutant-online'),
                    session(2001, 'x', '/home/u/campus'), session(3001, 'y', '/home/u/campus')]
        terminals = [{'name': 'comm', 'shell': 1638689}, {'name': 'master plan', 'shell': 2000}, {'name': 'minimal game', 'shell': 3000}]
        line = lambda *a: v.sender_line(list(a), sessions, terminals, PROJECTS, {})
        self.assertEqual(line('uds:/run/user/1000/cc-socks/1638690.sock'), 'comm')
        self.assertEqual(line('x', 'y'), 'master plan and minimal game')
        self.assertEqual(line('a', 'b', 'c', 'd'), 'four sessions')
        self.assertEqual(line('adjutant-online-96'), 'Adjutant online, ninety six')

    def test_projects_file(self):
        import tempfile
        with tempfile.NamedTemporaryFile('w', suffix='.yaml', delete=False) as f:
            f.write('# comment\nari-gym:\n  name: ari gym\n  aliases: [gym]\nari-anatomy:\n  name: "anatomy"\n')
        try:
            self.assertEqual(v.load_projects(f.name), {'ari-gym': 'ari gym', 'ari-anatomy': 'anatomy'})
        finally:
            os.unlink(f.name)
        self.assertEqual(v.load_projects('/nonexistent/projects.yaml'), {})


if __name__ == '__main__':
    unittest.main()
