import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { appendFileSync, closeSync, existsSync, mkdirSync, openSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { decodeWav } from '../audio/wav';
import type { UkrainianWords } from '../tts/engines/ukrainian';

/**
 * Ukrainian words met inside English speech, and the better versions made of them afterwards.
 *
 * The first time a word turns up, the Ukrainian voice says it and the word goes on a queue.
 * After the line has been spoken, scripts/kneighbour-voice.py --learn-queue works through the queue
 * in the background: it records the word in the Adjutant's own voice (kNN-VC) and tries her
 * English voice with the spelling learned in the training sessions, which the recogniser must
 * understand. Next time the word is said by, in this order: the learned English spelling if it was
 * understood, the recording, the Ukrainian voice.
 *
 * Folder: <cache>/ukrainian-words. Each word has <key>.json ({ text, learned?: { say, heard, ok }, recording? })
 * and maybe <key>.wav (22050 Hz, mono, no effect); the background job writes learn.log. ADJUTANT_UKRAINIAN_WORDS=off turns all of this off.
 */

export function wordKey(text: string): string {
  // The same key as word_key() in scripts/kneighbour-voice.py.
  const plain = text.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').toLowerCase().replace(/[’ʼ`]/g, "'")
    .replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/\s+/g, ' ').trim();
  return createHash('sha1').update(plain).digest('hex').slice(0, 16);
}

interface Entry { text: string; learned?: { say: string; heard: string; ok: boolean }; recording?: string }

export function ukrainianWords(cacheDir: string, root: string): (UkrainianWords & { stamp(text: string): string; learnAfter(seconds: number): void }) | undefined {
  if (process.env.ADJUTANT_UKRAINIAN_WORDS === 'off' || process.env.ADJUTANT_RAW_DIR) return undefined;
  const dir = join(cacheDir, 'ukrainian-words');
  const queue = join(dir, 'queue.txt');
  let queued = false;

  const entry = (text: string): Entry | null => {
    try { return JSON.parse(readFileSync(join(dir, `${wordKey(text)}.json`), 'utf8')) as Entry; } catch { return null; }
  };

  return {
    lookup(text) {
      const e = entry(text);
      if (e?.learned?.ok && e.learned.say) return { say: e.learned.say };
      if (e?.recording) {
        try {
          const bytes = readFileSync(join(dir, e.recording));
          return decodeWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
        } catch { /* gone: the Ukrainian voice again */ }
      }
      return null;
    },
    heard(text) {
      if (entry(text)?.recording) return;   // already worked on; nothing better to make
      mkdirSync(dir, { recursive: true });
      appendFileSync(queue, `${text.replace(/\s+/g, ' ').trim()}\n`);
      queued = true;
    },
    /** Changes when the folder gains a new version of some word, so a kept rendering with Cyrillic in it is made again. */
    stamp(text) {
      if (!/\p{Script=Cyrillic}/u.test(text)) return '';
      try { return String(statSync(dir).mtimeMs); } catch { return ''; }
    },
    /** Start the background job once the line has had `seconds` to play. */
    learnAfter(seconds) {
      if (!queued) return;
      queued = false;
      const script = join(root, 'scripts', 'kneighbour-voice.py');
      if (!existsSync(script)) return;
      const log = openSync(join(dir, 'learn.log'), 'a');
      const job = spawn('nice', ['-n', '15', 'python3', script, '--learn-queue', '--after', seconds.toFixed(1)], {
        detached: true, stdio: ['ignore', log, log], cwd: dirname(script),
      });
      closeSync(log);
      job.unref();
    },
  };
}
