"""Tests for voice.sh. Run: python3 -m unittest scripts/voice_sh_test.py"""
import os
import subprocess
import tempfile
import unittest

VOICE_SH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'voice.sh')


class Follow(unittest.TestCase):
    """`follow` keeps a byte offset into events.log, so a later `follow` starts after the last line delivered."""

    def run_follow(self, cache, lines):
        folder = os.path.join(cache, 'adjutant-voice', 'voice')
        os.makedirs(folder, exist_ok=True)
        with open(os.path.join(folder, 'events.log'), 'ab') as f:
            f.write(''.join(f'{line}\n' for line in lines).encode('utf-8'))
        # A stand-in listener that `follow` waits on; started detached, so it is reaped when it ends and not left a zombie.
        pid = subprocess.run(['sh', '-c', 'sleep 1 >/dev/null 2>&1 & echo $!'], capture_output=True, text=True).stdout.strip()
        with open(os.path.join(folder, 'listener.pid'), 'w') as f:
            f.write(pid)
        env = {**os.environ, 'XDG_CACHE_HOME': cache, 'LC_ALL': 'C.UTF-8'}
        out = subprocess.run([VOICE_SH, 'follow'], env=env, capture_output=True, timeout=10).stdout.decode('utf-8')
        return out.splitlines()[:-1]  # the last line is ENDED

    def test_ukrainian_lines_do_not_come_back(self):
        with tempfile.TemporaryDirectory() as cache:
            first = ['HEARD [uk] Знайди в Києві мемантин', 'HEARD [en] What is MTLS?']
            self.assertEqual(self.run_follow(cache, first), first)
            self.assertEqual(self.run_follow(cache, ['HEARD [en] Fix the bug']), ['HEARD [en] Fix the bug'])

    def test_offset_is_the_file_size_in_bytes(self):
        with tempfile.TemporaryDirectory() as cache:
            self.run_follow(cache, ['HEARD [uk] Повтори, будь ласка'])
            folder = os.path.join(cache, 'adjutant-voice', 'voice')
            with open(os.path.join(folder, 'delivered')) as f:
                self.assertEqual(int(f.read()), os.path.getsize(os.path.join(folder, 'events.log')))


if __name__ == '__main__':
    unittest.main()
