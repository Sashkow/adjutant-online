import { describe, expect, it } from 'vitest';
import { createBilingual, englishContext, type UkrainianWords } from '../tts/engines/ukrainian';
import { languageRuns } from '../tts/uk/runs';
import type { Engine } from '../tts/types';
import type { PiperDeps } from '../tts/engines/piper';
import { wordKey } from './ukrainian-words';

describe('wordKey', () => {
  it('ignores stress marks, case and punctuation, and keeps й and ї', () => {
    expect(wordKey('Ки́їв.')).toBe(wordKey('київ'));
    expect(wordKey('Київ')).not.toBe(wordKey('Киів'));
  });
});

describe('englishContext', () => {
  it('is true for Ukrainian names inside an English sentence', () => {
    expect(englishContext(languageRuns('Supply convoys from Київ are on schedule.'))).toBe(true);
  });
  it('is false for a Ukrainian sentence with an English file name', () => {
    expect(englishContext(languageRuns('Я оновив файл say.js сьогодні.'))).toBe(false);
  });
});

describe('a Ukrainian word inside English', () => {
  const said: string[] = [];
  const english: Engine = {
    supportsRate: true,
    load: async () => {},
    synth: async (text) => { said.push(text); return { samples: new Float32Array([0.5, 0.5]), sampleRate: 22050 }; },
  };
  const deps = {} as PiperDeps;   // the Ukrainian model is never reached in these cases

  it('uses the learned English spelling first', async () => {
    said.length = 0;
    const words: UkrainianWords = { lookup: () => ({ say: '[[kˈɪjɪw]]' }), heard: () => { throw new Error('not heard'); } };
    await createBilingual(deps, english, words).synth('Supply convoys from Київ are on schedule.', 1);
    expect(said).toContain('[[kˈɪjɪw]],');
  });

  it('uses the recording when there is no learned spelling', async () => {
    said.length = 0;
    const recording = new Float32Array([0.25, 0.25, 0.25]);
    const words: UkrainianWords = { lookup: () => ({ samples: recording, sampleRate: 22050 }), heard: () => { throw new Error('not heard'); } };
    const out = await createBilingual(deps, english, words).synth('Supply convoys from Київ are on schedule.', 1);
    expect(said.some((s) => /Київ/.test(s))).toBe(false);
    expect(Array.from(out.samples)).toEqual(expect.arrayContaining([0.25]));
  });
});
