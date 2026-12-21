import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { beforeAll, describe, expect, it } from 'vitest';
import { NEW_TERM, markNewTerms, splitAtNewTerms, BLIP_AFTER_SECONDS, MAX_CHARS, checkText, cardinal, digits, hasPath, joinWithGaps, normalisePeak, ordinal, prepareSpeech, speakNumbers, year, setWordList, speakPaths, splitName, respell, linePronunciation, splitParagraphs, splitSentences, tightenPauses, trimSilence, type PathContext } from './text';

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
  it('puts the tone only in the flagged gaps', () => {
    const s = new Float32Array(1000).fill(0.5);
    const out = joinWithGaps([s, s, s], 10000, 600, 0.3, [false, false, true]);
    const peak = (from: number, to: number) => Math.max(...Array.from(out.subarray(from, to), Math.abs));
    expect(peak(1000, 7000)).toBe(0); // sentence gap: silent
    expect(peak(8000, 14000)).toBeGreaterThan(0.05); // paragraph gap: blip
  });
});

beforeAll(() => {
  setWordList(gunzipSync(readFileSync(new URL('./data/words.txt.gz', import.meta.url))).toString().split('\n').filter(Boolean));
});

/** The text cases shared with the work edition, which reads the same file. */
type Case = { fn: string; input: string | number; expected: unknown; context?: PathContext };
const FIXTURES = JSON.parse(readFileSync(new URL('../../fixtures/speakable.json', import.meta.url), 'utf8')) as Case[];
const FUNCTIONS: Record<string, (input: never, context?: never) => unknown> = {
  splitSentences, splitParagraphs, respell, splitName, speakPaths, hasPath, cardinal, ordinal, year, digits, speakNumbers, prepareSpeech,
};

describe('shared fixtures', () => {
  it.each(FIXTURES.map((c) => [c.fn, JSON.stringify(c.input), c] as const))('%s %s', (_fn, _input, { fn, input, context, expected }) => {
    expect(FUNCTIONS[fn](input as never, context as never)).toEqual(expected);
  });
});

it('no digit is left in plain English', () => {
  expect(speakNumbers('Experiment 2273 progressing. Port 8080 is open. Build took 3.5s. Merged commit 2f02c3b. 3/5 passed.')).not.toMatch(/\d/);
});

describe('new-term markers', () => {
  it('turns [new] into the marker and keeps the rest', () => {
    expect(markNewTerms('Next comes [new] isoform switching.')).toBe(`Next comes ${NEW_TERM}isoform switching.`);
  });

  it('survives the speech preparation', () => {
    expect(prepareSpeech(markNewTerms('Next comes [new] isoform switching.'))).toContain(`${NEW_TERM}isoform switching`);
  });

  it('puts the blip before a marked sentence and before a term inside one', () => {
    const { sentences, startsParagraph } = splitParagraphs(markNewTerms('One plain line. [new] Isoform switching. Then we look at [new] splicing.\nNext paragraph.'));
    const out = splitAtNewTerms(sentences, startsParagraph);
    expect(out.sentences).toEqual(['One plain line.', 'Isoform switching.', 'Then we look at', 'splicing.', 'Next paragraph.']);
    expect(out.blipBefore).toEqual([false, true, false, true, true]);
    expect(out.leadBlip).toBe(false);
  });

  it('reports a marked first piece', () => {
    const { sentences, startsParagraph } = splitParagraphs(markNewTerms('[new] Isoform switching.'));
    expect(splitAtNewTerms(sentences, startsParagraph)).toEqual({ sentences: ['Isoform switching.'], blipBefore: [false], leadBlip: true, distinct: [false] });
  });

  it('sets a several-word term apart, to be spoken word by word', () => {
    const prepared = prepareSpeech(markNewTerms('Imputation uses [new: nuclear norm minimization]. It fills gaps.'));
    const { sentences, startsParagraph } = splitParagraphs(prepared);
    const out = splitAtNewTerms(sentences, startsParagraph);
    expect(out.sentences).toEqual(['Imputation uses', 'nuclear norm minimization', 'It fills gaps.']);
    expect(out.blipBefore).toEqual([false, true, false]);
    expect(out.distinct).toEqual([false, true, false]);
  });

  it('keeps the words after a term in the same sentence', () => {
    const { sentences, startsParagraph } = splitParagraphs(markNewTerms('We use [new: nuclear norm minimization] for the gaps.'));
    const out = splitAtNewTerms(sentences, startsParagraph);
    expect(out.sentences).toEqual(['We use', 'nuclear norm minimization', 'for the gaps.']);
    expect(out.distinct).toEqual([false, true, false]);
    expect(out.blipBefore).toEqual([false, true, false]);
  });
});

describe('linePronunciation', () => {
  it('gives the approved phonemes for a sentence that is exactly a fixed line', () => {
    expect(linePronunciation('Research complete.')).toBe('ɹˈiːsɜːtʃ kəmplˈiːt');
    expect(linePronunciation('Upgrade complete.')).toBe('ˈʌp ɡɹeɪd kəmplˈiːt');
    expect(linePronunciation('Not enough energy.')).toBe('nɑːt ɪnˈʌf ɛnˈɜːdʒi');
    expect(linePronunciation('Not enough minerals.')).toBe('nɑːt ɪnˈʌf mɪnˈɜːlz');
  });

  it('ignores capitals, outer spaces and the closing mark', () => {
    expect(linePronunciation('  UPGRADE  complete! ')).toBe('ˈʌp ɡɹeɪd kəmplˈiːt');
    expect(linePronunciation('not enough minerals')).toBe('nɑːt ɪnˈʌf mɪnˈɜːlz');
  });

  it('finds the line after the opening words of a notification, once the text is split into sentences', () => {
    expect(splitSentences('Priority alert! Not enough energy.').map(linePronunciation)).toEqual([undefined, 'nɑːt ɪnˈʌf ɛnˈɜːdʒi']);
    expect(splitSentences('Message from shop api. Upgrade complete. The parser is fixed.').map(linePronunciation)).toEqual([undefined, 'ˈʌp ɡɹeɪd kəmplˈiːt', undefined]);
  });

  it('leaves the same words inside another sentence alone', () => {
    expect(linePronunciation('The upgrade of the parser needs more energy.')).toBeUndefined();
    expect(linePronunciation('Upgrade complete, at last.')).toBeUndefined();
    expect(linePronunciation('constructor')).toBeUndefined();
    expect(respell('The upgrade is complete.')).toBe('The ubgrade is complete.');
  });
});

describe('Kyiv', () => {
  it('is said by the Ukrainian voice, stressed on the first syllable, whether written Kyiv or Kiev', () => {
    expect(prepareSpeech('Kyiv and Kiev; KYIV, kyiv.')).toBe('Ки\u0301їв and Ки\u0301їв; Ки\u0301їв, Ки\u0301їв.');
    expect(prepareSpeech('Kyivstar and Kievan Rus')).toBe('Kyivstar and Kievan Rus');
    expect(respell('The Kyiv office')).toBe('The Kyiv office');
  });
});
