import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DEFAULT_PRESET } from '../effect/preset';
import { prepare } from '../effect/delivery';
import { RENDER_SAMPLE_RATE, loopCompensation } from '../effect/graph';
import { renderOffline } from '../effect/render';
import { decodeWav, encodeWav } from '../audio/wav';
import { normalisePeak } from '../tts/text';

/**
 * The Adjutant's effect on a voice that is already recorded: `node dist-cli/kneighbour-fx.js in.wav out.wav`.
 * scripts/kneighbour-voice.py uses it on speech converted to her timbre, which arrives with no effect.
 * Same pitch shaping and effect chain as a spoken line, with no opening tone.
 */

const [input, output] = process.argv.slice(2);
if (!input || !output) {
  console.error('usage: node dist-cli/kneighbour-fx.js <in.wav> <out.wav>');
  process.exit(2);
}
const require = createRequire(import.meta.url);
(globalThis as Record<string, unknown>).OfflineAudioContext ??= require('node-web-audio-api').OfflineAudioContext;
loopCompensation.seconds = 128 / RENDER_SAMPLE_RATE;

const bytes = readFileSync(input);
const { samples, sampleRate } = decodeWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
const settings = { ...DEFAULT_PRESET, introLevel: 0 };
const speech = prepare({ samples: normalisePeak(samples), sampleRate }, settings);
const rendered = await renderOffline(speech.samples, speech.sampleRate, settings);
writeFileSync(output, Buffer.from(encodeWav(rendered, RENDER_SAMPLE_RATE)));
