import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { BLIP_AFTER_SECONDS, MAX_CHARS, checkText, cardinal, digits, hasPath, joinWithGaps, normalisePeak, ordinal, prepareSpeech, speakNumbers, year, setWordList, speakPaths, splitName, splitParagraphs, splitSentences, tightenPauses, trimSilence, type PathContext } from './text';

describe('checkText', () => {
  it('rejects empty and whitespace-only text', () => {
    expect(checkText('')).toEqual({ ok: false, reason: 'empty' });
    expect(checkText('  \n\t ')).toEqual({ ok: false, reason: 'empty' });
  });

  it('accepts text at the limit and rejects text over it', () => {
    expect(checkText('a'.repeat(MAX_CHARS)).ok).toBe(true);
    expect(checkText('a'.repeat(MAX_CHARS + 1))).toEqual({ ok: false, reason: 'too-long' });
  });

  it('trims accepted text', () => {
    expect(checkText('  hello  ')).toEqual({ ok: true, text: 'hello' });
  });
});

describe('splitSentences', () => {
  it('splits on sentence punctuation and line breaks', () => {
    expect(splitSentences('One. Two! Three? Four')).toEqual(['One.', 'Two!', 'Three?', 'Four']);
    expect(splitSentences('Line one\nLine two')).toEqual(['Line one', 'Line two']);
  });

  it('keeps closing quotes with their sentence', () => {
    expect(splitSentences('She said "go." Then left.')).toEqual(['She said "go."', 'Then left.']);
  });

  it('does not split decimals and drops fragments with nothing to say', () => {
    expect(splitSentences('Version 2.5 is ready.')).toEqual(['Version 2.5 is ready.']);
    expect(splitSentences('Hello. ... !')).toEqual(['Hello.']);
  });
});

describe('joinWithGaps', () => {
  const a = new Float32Array(100).fill(0.5);
  const b = new Float32Array(50).fill(-0.5);

  it('puts exactly the configured silence between sentences', () => {
    const out = joinWithGaps([a, b], 1000, 400);
    expect(out.length).toBe(100 + 400 + 50);
    expect(out[99]).toBe(0.5);
    expect(Array.from(out.subarray(100, 500)).every((v) => v === 0)).toBe(true);
    expect(out[500]).toBe(-0.5);
  });

  it('adds no gap for a single sentence or a zero gap', () => {
    expect(joinWithGaps([a], 1000, 400).length).toBe(100);
    expect(joinWithGaps([a, b], 1000, 0).length).toBe(150);
  });
});

describe('trimSilence', () => {
  it('removes leading and trailing silence but keeps a short pad', () => {
    const s = new Float32Array(3000);
    s.fill(0.3, 1000, 2000);
    const out = trimSilence(s, 1000); // pad = 10 samples
    expect(out.length).toBe(1020);
    expect(out[10]).toBeCloseTo(0.3);
  });

  it('returns an empty result for pure silence', () => {
    expect(trimSilence(new Float32Array(500), 1000).length).toBeLessThanOrEqual(20);
  });
});

describe('normalisePeak', () => {
  it('scales the loudest sample to the target', () => {
    const out = normalisePeak(new Float32Array([0.1, -0.3, 0.2]), 0.9);
    expect(out[1]).toBeCloseTo(-0.9);
    expect(out[0]).toBeCloseTo(0.3);
  });

  it('leaves silence untouched', () => {
    const silent = new Float32Array(10);
    expect(normalisePeak(silent)).toBe(silent);
  });
});

describe('tightenPauses', () => {
  const sr = 1000;
  const tone = (n: number) => new Float32Array(n).map((_, i) => 0.5 * Math.sin(i * 0.9));
  // speech, a 400 ms pause, speech, a 40 ms gap (like a stop consonant), speech
  const build = () => {
    const x = new Float32Array(300 + 400 + 300 + 40 + 300);
    x.set(tone(300), 0); x.set(tone(300), 700); x.set(tone(300), 1040);
    return x;
  };

  it('does nothing at flow 0', () => {
    const x = build();
    expect(tightenPauses(x, sr, 0)).toBe(x);
  });

  it('shortens a long internal pause but keeps some of it', () => {
    const out = tightenPauses(build(), sr, 1);
    const removed = build().length - out.length;
    expect(removed).toBeGreaterThan(180);
    expect(removed).toBeLessThan(360);
  });

  it('removes more at higher flow', () => {
    expect(tightenPauses(build(), sr, 1).length).toBeLessThan(tightenPauses(build(), sr, 0.4).length);
  });

  it('leaves very short gaps and the speech itself untouched', () => {
    const x = build();
    const out = tightenPauses(x, sr, 1);
    // The tail (40 ms gap + last burst) is unchanged, just earlier.
    const tail = 340;
    expect(Array.from(out.subarray(out.length - tail))).toEqual(Array.from(x.subarray(x.length - tail)));
    expect(Array.from(out.subarray(0, 290))).toEqual(Array.from(x.subarray(0, 290)));
  });

  it('does not touch silence at the very start or end', () => {
    const x = new Float32Array(1000);
    x.set(tone(300), 350);
    expect(tightenPauses(x, sr, 1).length).toBe(1000);
  });
});

describe('sentence blip', () => {
  const a = new Float32Array(1000).fill(0.5), b = new Float32Array(1000).fill(-0.5);
  it('puts a quiet tone into the gap, BLIP_AFTER_SECONDS before the next words, and nowhere else', () => {
    const out = joinWithGaps([a, b], 10000, 600, 0.3);
    const gap = out.subarray(1000, 7000);
    const end = 6000 - Math.round(BLIP_AFTER_SECONDS * 10000);
    const mid = gap.subarray(end - 1000, end), edge = gap.subarray(0, end - 1200);
    expect(Math.max(...Array.from(gap.subarray(end), Math.abs))).toBe(0);
    const rms = (x: Float32Array) => Math.sqrt(x.reduce((e, v) => e + v * v, 0) / x.length);
    expect(rms(edge)).toBe(0);
    expect(rms(mid) / 0.5).toBeGreaterThan(0.2);
    expect(rms(mid) / 0.5).toBeLessThan(0.4);
    expect(out.length).toBe(joinWithGaps([a, b], 10000, 600).length);
  });

  it('is skipped when the gap is too short to hold it', () => {
    expect(Array.from(joinWithGaps([a, b], 10000, 100, 0.3))).toEqual(Array.from(joinWithGaps([a, b], 10000, 100)));
  });
});

describe('paragraph blip', () => {
  it('flags the first sentence of each later paragraph', () => {
    expect(splitParagraphs('One. Two.\n\nThree. Four.\nFive.')).toEqual({
      sentences: ['One.', 'Two.', 'Three.', 'Four.', 'Five.'],
      startsParagraph: [false, false, true, false, true],
    });
    expect(splitParagraphs('...\nOne.').startsParagraph).toEqual([false]);
  });
  it('puts the tone only in the flagged gaps', () => {
    const s = new Float32Array(1000).fill(0.5);
    const out = joinWithGaps([s, s, s], 10000, 600, 0.3, [false, false, true]);
    const peak = (from: number, to: number) => Math.max(...Array.from(out.subarray(from, to), Math.abs));
    expect(peak(1000, 7000)).toBe(0); // sentence gap: silent
    expect(peak(8000, 14000)).toBeGreaterThan(0.05); // paragraph gap: blip
  });
});

describe('respell', () => {
  it('gives the voice model a spelling of "upgrade" that it says as one word', async () => {
    const { respell } = await import('./text');
    expect(respell('Upgrade complete. The upgrades are ready.')).toBe('Ubgrade complete. The ubgrades are ready.');
    expect(respell('Update complete.')).toBe('Update complete.');
  });
  it('gives the voice model "slaash" for "slash", which came out as a breathy "ph" when doubled', async () => {
    const { respell } = await import('./text');
    expect(respell('Slash slash. He slashed it.')).toBe('Slaash slaash. He slaashed it.');
    expect(respell('slaying')).toBe('slaying');
    expect(respell('slash\u200b slash')).toBe('slash\u200b slaash');
  });
});

beforeAll(() => {
  setWordList(gunzipSync(readFileSync(new URL('./data/words.txt.gz', import.meta.url))).toString().split('\n').filter(Boolean));
});

describe('splitName', () => {
  it('splits camel case and a glued word', () => {
    expect(splitName('MirrorbyUdayNakade')).toBe('Mirror by Uday Nakade');
  });
  it('splits at separators', () => {
    expect(splitName('voice_listen_test')).toBe('voice listen test');
    expect(splitName('adjutant-online')).toBe('adjutant online');
  });
  it('splits digits and glued words', () => {
    expect(splitName('img2threejs')).toBe('img 2 three js');
  });
  it('spaces acronyms as letters', () => {
    expect(splitName('HTTPServer')).toBe('H T T P Server');
  });
  it('keeps names that are not made of listed words', () => {
    expect(splitName('Nakade')).toBe('Nakade');
    expect(splitName('xq7zt')).toBe('xq 7 zt');
    expect(splitName('Kubernetes')).toBe('Kubernetes');
  });
});

describe('speakPaths', () => {
  const project = { root: '/home/shivers/thoughtbubble/adjutant-online', name: 'Adjutant Online' };
  const home = '/home/shivers';
  const here: PathContext = { home, position: project.root, projects: [project] };

  it('says a folder path where a place is expected', () => {
    expect(speakPaths('The lake photo is at /usr/share/backgrounds/')).toBe('The lake photo is at Backgrounds folder, located in the system shared files');
  });
  it('says the file that started this change', () => {
    expect(speakPaths('See /usr/share/backgrounds/MirrorbyUdayNakade.jpg.'))
      .toBe('See Picture file Mirror by Uday Nakade, located in the backgrounds folder of the system shared files.');
  });
  it('keeps punctuation after a path and drops line numbers', () => {
    expect(speakPaths('See (/etc/hosts.txt), then stop.')).toBe('See (Text file hosts, located in the system settings), then stop.');
    expect(speakPaths('Broken at /home/shivers/thoughtbubble/adjutant-online/src/tts/text.ts:52:7, sorry.', { home, projects: [project] }))
      .toBe('Broken at TypeScript file text, located in the tts folder of the Adjutant Online project, sorry.');
  });
  it('uses the root form', () => {
    expect(speakPaths('/home/shivers/thoughtbubble/adjutant-online/package.json', { projects: [project] }))
      .toBe('Package settings file, located in Adjutant Online root');
  });
  describe('relative to our position', () => {
    it('in the working folder', () => {
      expect(speakPaths('README.md', here)).toBe('Read-me file, located at this location');
      expect(speakPaths('./README.md', here)).toBe('Read-me file, located at this location');
    });
    it('one and two levels down', () => {
      expect(speakPaths('scripts/voice.sh', here)).toBe('Shell script voice, located in the scripts folder, directly below our position');
      expect(speakPaths('src/tts/text.ts', here)).toBe('TypeScript file text, located in the tts folder, beneath this area');
    });
    it('a sibling folder and the parent', () => {
      const src = { ...here, position: `${project.root}/src` };
      expect(speakPaths('../docs/notes.md', src)).toBe('Markdown document notes, located in the adjacent docs folder');
      expect(speakPaths('../notes.md', src)).toBe('Markdown document notes, located just outside our position');
    });
    it('elsewhere in the same project', () => {
      const src = { ...here, position: `${project.root}/src` };
      expect(speakPaths(`${project.root}/vscode-extension/rephrase.js`, src))
        .toBe('JavaScript file rephrase, located in the vscode extension folder, within our defensive perimeter');
    });
    it('no working folder: the folder alone', () => {
      expect(speakPaths('src/tts/text.ts')).toBe('TypeScript file text, located in the tts folder');
    });
  });
  describe('the larger place', () => {
    it('a system folder', () => {
      expect(speakPaths('/etc/ssh/sshd_config.txt')).toBe('Text file sshd config, located in the ssh folder of the system settings');
    });
    it('the home folder', () => {
      expect(speakPaths('~/.cache/adjutant-voice/last-reading.txt', { home }))
        .toBe('Text file last reading, located in the adjutant voice folder of your cache folder');
      expect(speakPaths('~/notes.md', { home })).toBe('Markdown document notes, located in your home folder');
    });
    it('no context at all', () => {
      expect(speakPaths('/srv/data/photos/beach.png')).toBe('Picture file beach, located in the photos folder of the data folder');
    });
    it('a folder path', () => {
      expect(speakPaths('/usr/share/backgrounds/')).toBe('Backgrounds folder, located in the system shared files');
    });
    it('trims the larger place when asked', () => {
      expect(speakPaths('/srv/data/photos/beach.png', { short: true })).toBe('Picture file beach, located in the photos folder');
    });
  });
  describe('kinds', () => {
    it('known and unknown extensions', () => {
      expect(speakPaths('/tmp/alert.wav')).toBe('Sound recording alert, located in the temporary files');
      expect(speakPaths('/srv/deploy.tf')).toBe('T F file deploy, located in the srv folder');
    });
    it('well-known names by role', () => {
      expect(speakPaths('/srv/app/SKILL.md')).toBe('Skill file, located in the app folder of the srv folder');
    });
  });
  describe('left alone', () => {
    it.each(['1/2', 'read/write', 'on 11/29 at noon', 'and/or', 'Use /clear now', 'Node.js is fine', 'see https://example.com/a/b.html', 'e.g. this'])('%s', (text) => {
      expect(speakPaths(text)).toBe(text);
    });
    it('Ukrainian lines', () => {
      const text = 'Файл у /usr/share/backgrounds/a.jpg готовий.';
      expect(speakPaths(text)).toBe(text);
      expect(speakPaths(`${text}\nSee /etc/hosts.txt`)).toBe(`${text}\nSee Text file hosts, located in the system settings`);
    });
  });
  it('hasPath', () => {
    expect(hasPath('open src/tts/text.ts now')).toBe(true);
    expect(hasPath('1/2 and read/write')).toBe(false);
  });
});

describe('number words', () => {
  it.each([[0, 'zero'], [7, 'seven'], [13, 'thirteen'], [20, 'twenty'], [21, 'twenty-one'], [100, 'one hundred'], [128, 'one hundred twenty-eight'], [1000, 'one thousand'], [1234, 'one thousand two hundred thirty-four'], [1000000, 'one million']])('cardinal %i', (n, words) => {
    expect(cardinal(n)).toBe(words);
  });
  it.each([[1, 'first'], [2, 'second'], [3, 'third'], [11, 'eleventh'], [22, 'twenty-second'], [20, 'twentieth'], [100, 'one hundredth']])('ordinal %i', (n, words) => {
    expect(ordinal(n)).toBe(words);
  });
  it.each([[2000, 'two thousand'], [2009, 'two thousand nine'], [2026, 'twenty twenty-six'], [1998, 'nineteen ninety-eight'], [1905, 'nineteen zero five'], [1900, 'nineteen hundred']])('year %i', (n, words) => {
    expect(year(n)).toBe(words);
  });
  it('digits', () => expect(digits('2073')).toBe('two zero seven three'));
});

describe('speakNumbers', () => {
  it.each([
    ['16 stations reported.', 'sixteen stations reported.'],
    ['Exit code 128.', 'Exit code one hundred twenty-eight.'],
    ['Experiment 2273 progressing.', 'Experiment two two seven three progressing.'],
    ['Port 8080 is open.', 'Port eight zero eight zero is open.'],
    ['Deleted 1,234 files.', 'Deleted one thousand two hundred thirty-four files.'],
    ['Released in 2026.', 'Released in twenty twenty-six.'],
    ['Call it T-280 now', 'Call it T two eighty now'],
    ['Call it T-208 now', 'Call it T two zero eight now'],
    ['Call it F-1650 now', 'Call it F sixteen fifty now'],
    ['code B05', 'code B zero five'],
    ['port 8080', 'port eight zero eight zero'],
    ['0.25', 'zero point two five'],
    ['Merged commit 2f02c3b.', 'Merged commit two F zero two.'],
    ['a MP3 and H264', 'a M P three and H two six four'],
    ['Build took 3.5s, then 250ms.', 'Build took three point five seconds, then two hundred fifty milliseconds.'],
    ['Now v1.2.10 and 1.2.10', 'Now version one point two point ten and one point two point ten'],
    ['87% and $5', 'eighty-seven percent and five dollars'],
    ['3/5 passed', 'three of five passed'],
    ['1/2 and 3/4', 'one half and three quarters'],
    ['3-5 files', 'three to five files'],
    ['the 22nd', 'the twenty-second'],
    ['007 is here', 'zero zero seven is here'],
  ])('%s', (text, spoken) => expect(speakNumbers(text)).toBe(spoken));

  it('risk cases', () => {
    expect(speakNumbers('Deleted 1234 files')).toBe('Deleted one thousand two hundred thirty-four files');
    expect(speakNumbers('Deleted 1234 Files.')).toBe('Deleted one thousand two hundred thirty-four Files.');
    expect(speakNumbers('Then Norad 3000 fell.')).toBe('Then Norad three zero zero zero fell.');
    expect(speakNumbers('a deadbeef here')).toBe('a deadbeef here');
    expect(speakNumbers('in 2026 rows')).toBe('in twenty twenty-six rows');
    expect(speakNumbers('It is -5 now')).toBe('It is minus five now');
    expect(speakNumbers('wait 1 second')).toBe('wait one second');
    expect(speakNumbers('wait 1s')).toBe('wait one second');
  });
  it('leaves times, dates and Cyrillic alone', () => {
    for (const text of ['at 14:30 today', 'on 2026-12-01 ok', 'Файл 42 готовий.']) expect(speakNumbers(text)).toBe(text);
    expect(speakNumbers('Файл 42 готовий.\nPort 80 open')).toBe('Файл 42 готовий.\nPort eighty open');
  });
  it('very large numbers are read digit by digit', () => expect(speakNumbers('id 1234567890123')).toBe('id one two three four five six seven eight nine zero one two three'));
  it('no digit is left in plain English', () => {
    expect(speakNumbers('Experiment 2273 progressing. Port 8080 is open. Build took 3.5s. Merged commit 2f02c3b. 3/5 passed.')).not.toMatch(/\d/);
  });
});

describe('prepareSpeech', () => {
  it('1/2 and 11/29 pass the path step and are read by the number step', () => {
    expect(speakPaths('1/2 and 11/29')).toBe('1/2 and 11/29');
    expect(prepareSpeech('1/2 and 11/29')).toBe('one half and eleven of twenty-nine');
  });
  it('paths first, then numbers', () => {
    expect(prepareSpeech('See /etc/hosts.txt, 3 times.')).toBe('See Text file hosts, located in the system settings, three times.');
  });
});
