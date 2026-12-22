import { createHash } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_PRESET } from '../effect/preset';
import type { Settings } from '../effect/params';
import { prepare, synthOptions } from '../effect/delivery';
import { CHATTER_LEVEL, COMLINK_LEVEL, DOUBLE_BEEP_LEVEL, comlink, doubleBeep, introTone, withChatter, withIntro } from '../effect/intro';
import { RENDER_SAMPLE_RATE, loopCompensation } from '../effect/graph';
import { renderOffline } from '../effect/render';
import { decodeWav, encodeWav } from '../audio/wav';
import { decodeState } from '../effect/link';
import { joinWithGaps, markNewTerms, normalisePeak, splitAtNewTerms, projectName, prepareSpeech, sentenceBounds, splitParagraphs, tightenPauses, trimSilence, type PathContext } from '../tts/text';
import { ensureWordList } from '../tts/wordlist';
import { createPiper, type PiperDeps } from '../tts/engines/piper';
import { checkSha256, expectedSha256, modelFileName } from '../tts/engines/checksums';
import { createBilingual } from '../tts/engines/ukrainian';
import { ukrainianWords } from './ukrainian-words';
import { WHERE_WAS_I } from './interrupt';
import { Turn } from './turn';

/**
 * The voice outside a browser: the same model, delivery shaping and effect
 * chain as the page, with the native ONNX runtime, a Web Audio implementation
 * for Node, and files on disk in place of the browser's caches.
 */

const require = createRequire(import.meta.url);
export const CACHE_DIR = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'adjutant-voice');
const MODEL_DIR = join(CACHE_DIR, 'models');
const SPOKEN_DIR = join(CACHE_DIR, 'spoken');
/** Rendered phrases kept for reuse; notifications repeat themselves a lot. */
const SPOKEN_KEEP = 200;
/** Bump when the voice code changes in a way that should invalidate kept phrases. */
const VOICE_VERSION = 31;  // 31: "Kyiv" and "Kiev" are said by the Ukrainian voice as "Ки́їв", stressed first; 26: four fixed lines have the pronunciation the owner approved, as phonemes (src/tts/text.ts); 24: "slash" is respelled "slaash"; 23: the two nuclear lines are prepared with the game's melody

const sha256 = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

/**
 * A voice file from the cache, downloaded first if it is missing. Every download is checked against its
 * SHA-256 (checksums.ts) before it is saved. A cached file is checked again only when it may have changed:
 * the hash it passed with, its size and its modification time are kept beside it (`<file>.sha256`), so
 * ordinary runs do not read 78 MB through the hash. A cached file that fails the check is removed and
 * downloaded again.
 */
async function fetchToDisk(url: string, expectedBytes: number, onProgress: (loaded: number, total: number) => void): Promise<ArrayBuffer> {
  mkdirSync(MODEL_DIR, { recursive: true });
  const expected = expectedSha256(url);
  const file = join(MODEL_DIR, modelFileName(url));
  const stamp = `${file}.sha256`;
  const stampFor = (): string => { const s = statSync(file); return `${expected} ${s.size} ${s.mtimeMs}`; };
  if (existsSync(file) && !(existsSync(stamp) && readFileSync(stamp, 'utf8').trim() === stampFor())) {
    if (sha256(readFileSync(file)) === expected) writeFileSync(stamp, `${stampFor()}\n`);
    else { unlinkSync(file); if (existsSync(stamp)) unlinkSync(stamp); }
  }
  if (!existsSync(file) || (expectedBytes > 0 && statSync(file).size !== expectedBytes)) {
    const res = await fetch(url);
    if (!res.ok || !res.body) throw new Error(`Download failed (${res.status}) for ${modelFileName(url)}`);
    const total = Number(res.headers.get('content-length')) || expectedBytes;
    const parts: Uint8Array[] = [];
    let loaded = 0;
    for await (const part of res.body as unknown as AsyncIterable<Uint8Array>) {
      parts.push(part);
      loaded += part.length;
      if (expectedBytes > 0) onProgress(loaded, Math.max(total, loaded));
    }
    const downloaded = Buffer.concat(parts);
    checkSha256(url, sha256(downloaded));
    writeFileSync(`${file}.part`, downloaded);
    renameSync(`${file}.part`, file);
    writeFileSync(stamp, `${stampFor()}\n`);
  }
  const bytes = readFileSync(file);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function settingsFromLink(link: string | undefined): Settings {
  if (!link) return { ...DEFAULT_PRESET };
  return decodeState(link.includes('#') ? link.slice(link.indexOf('#')) : link, DEFAULT_PRESET).settings;
}

/** The lead-in blip's gap: 0.11 s of silence, the 0.11 s blip, then BLIP_AFTER_SECONDS (0.36 s, heard as about 0.28 s,
 *  as in the game) before the first word. */
const BLIP_LEAD_MS = 580;

/** What the path phrases need to know on this machine: the home folder, "our position" and its project, and which paths are folders. */
export function pathContext(position?: string): PathContext {
  const home = homedir();
  const here = position && position !== home && position !== '/' ? position : undefined;
  let root: string | undefined;
  if (here) {
    try { root = execFileSync('git', ['-C', here, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { /* not in a repository */ }
  }
  return {
    home,
    position: here,
    projects: root && root !== home ? [{ root, name: projectName(basename(root)) }] : [],
    isFolder: (path) => {
      try { return statSync(path.startsWith('~/') ? home + path.slice(1) : path).isDirectory(); } catch { return undefined; }
    },
  };
}

/**
 * The processed speech for `text` as a WAV file on disk. Reuses an earlier rendering of the same words.
 * `lead` is the sound before the first word: the intro tone; for a piece that continues an earlier
 * one (the next paragraph of a reading) the short blip that separates paragraphs; or the double beep
 * that opens a reading; or nothing ('plain', a line of a slow reading).
 * `tailBlip` puts the paragraph blip after the last word (slow reading: the tone after a hard part).
 * A "[new]" in the text puts the paragraph blip before the words that follow it (slow reading: before a new term);
 * "[new: several words]" also speaks those words one by one, so each is heard.
 */
export async function renderToFile(text: string, settings: Settings, onProgress: (loaded: number, total: number) => void = () => {}, lead: 'intro' | 'plain' | 'blip' | 'double-beep' | 'comlink' = 'intro', position?: string, tailBlip = false): Promise<string> {
  // File paths become phrases before anything else; the saved or shown text keeps the path.
  await ensureWordList(text, async () => {
    const bytes = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tts', 'data', 'words.txt.gz'));
    return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
  });
  text = prepareSpeech(markNewTerms(text), pathContext(position));
  if (lead !== 'intro') settings = { ...settings, introLevel: 0 };
  mkdirSync(SPOKEN_DIR, { recursive: true });
  // dist-cli/say.js sits one folder below the project root.
  const words = ukrainianWords(CACHE_DIR, join(dirname(fileURLToPath(import.meta.url)), '..'));
  const key = createHash('sha1').update(JSON.stringify([VOICE_VERSION, text, preparedStamp(text), words?.stamp(text) ?? '', settings, ...(lead === 'intro' ? [] : [lead === 'double-beep' ? 'double-beep-3' : lead === 'comlink' ? 'comlink-2' : lead]), ...(tailBlip ? ['tail-blip'] : [])])).digest('hex');
  const file = join(SPOKEN_DIR, `${key}.wav`);
  // A raw-voice request (scripts/shape-line.py, scripts/kneighbour-voice.py) needs the line synthesised, so it skips the kept copy.
  if (existsSync(file) && !process.env.ADJUTANT_RAW_DIR) return file;

  const paragraphs = splitParagraphs(text.trim());
  const { sentences, blipBefore, leadBlip, distinct } = splitAtNewTerms(paragraphs.sentences, paragraphs.startsParagraph);
  if (leadBlip && (lead === 'intro' || lead === 'plain')) lead = 'blip';   // a new term at the very start
  if (sentences.length === 0) throw new Error('There is no text to speak.');

  const ort = require('onnxruntime-node');
  const { phonemize } = await import('phonemizer');
  const audio = require('node-web-audio-api');
  (globalThis as Record<string, unknown>).OfflineAudioContext ??= audio.OfflineAudioContext;
  loopCompensation.seconds = 128 / RENDER_SAMPLE_RATE;

  const deps: PiperDeps = {
    ort,
    phonemize: phonemize as (text: string, voice: string) => Promise<string[]>,
    fetchBytes: fetchToDisk,
    createSession: (model) => ort.InferenceSession.create(new Uint8Array(model)),
    stressData: async () => {
      // dist-cli/say.js sits one folder below the project root.
      const bytes = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'tts', 'uk', 'uk-stress.bin.gz'));
      return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    },
  };
  const engine = createBilingual(deps, createPiper(deps, null), words);
  await engine.load(onProgress);

  const opts = synthOptions(settings);
  const chunks: Float32Array[] = [];
  let sampleRate = 22050;
  for (const [index, sentence] of sentences.entries()) {
    if (distinct[index]) {
      const term = await distinctTerm(engine, sentence, opts.rate);
      sampleRate = term.sampleRate;
      chunks.push(term.samples);
      continue;
    }
    const ready = process.env.ADJUTANT_RAW_DIR ? undefined : preparedLine(sentence);
    if (ready) {
      sampleRate = ready.sampleRate;
      chunks.push(ready.samples);
      continue;
    }
    const out = await engine.synth(sentence, opts.rate);
    sampleRate = out.sampleRate;
    const chunk = tightenPauses(trimSilence(out.samples, sampleRate), sampleRate, opts.flow);
    // For scripts/shape-line.py: the voice before any shaping and before the effect.
    if (process.env.ADJUTANT_RAW_DIR) writeFileSync(join(process.env.ADJUTANT_RAW_DIR, `raw-${chunks.length}.wav`), Buffer.from(encodeWav(chunk, sampleRate)));
    chunks.push(isAlertWord(sentence) ? alertWord(chunk, sampleRate) : sentence.trim() === WHERE_WAS_I ? whereWasI(chunk) : chunk);
  }
  let samples = joinWithGaps(chunks, sampleRate, opts.gapMs, opts.blipLevel, blipBefore);
  let bounds = sentenceBounds(chunks, sampleRate, opts.gapMs);
  if (lead === 'blip') {
    // The same blip that separates paragraphs inside one piece, here opening the piece.
    const body = samples.length;
    samples = joinWithGaps([new Float32Array(0), samples], sampleRate, BLIP_LEAD_MS, opts.blipLevel || DEFAULT_PRESET.blipLevel);
    const shift = samples.length - body;
    // An empty first entry, so every real sentence counts as a later one and keeps its opening lift.
    bounds = [[0, 0], ...bounds.map(([a, b]): [number, number] => [a + shift, b + shift])];
  }
  if (tailBlip) {
    // The same blip again, after the last word: silence, the blip, then the tail of the gap (cut by the player's pause).
    samples = joinWithGaps([samples, new Float32Array(0)], sampleRate, BLIP_LEAD_MS, opts.blipLevel || DEFAULT_PRESET.blipLevel);
  }
  const speech = prepare({ samples: normalisePeak(samples), sampleRate, bounds }, settings);
  let rendered = await renderOffline(speech.samples, speech.sampleRate, settings);
  if (lead === 'double-beep') {
    // Added after the effect chain, so the beep stays dry while the voice carries the effect.
    rendered = withIntro(rendered, RENDER_SAMPLE_RATE, DOUBLE_BEEP_LEVEL, doubleBeep(RENDER_SAMPLE_RATE));
  } else if (lead === 'comlink') {
    // The briefing's com-link blip and the data chatter under the words, both dry, for a report of many transmissions.
    rendered = withIntro(withChatter(rendered, RENDER_SAMPLE_RATE, CHATTER_LEVEL), RENDER_SAMPLE_RATE, COMLINK_LEVEL, comlink(RENDER_SAMPLE_RATE));
  }
  // Where each sentence begins in the finished audio, so a reading that is interrupted knows where it was.
  const leadSeconds = (settings.introLevel > 0 ? introTone(speech.sampleRate).length / speech.sampleRate : 0)
    + (lead === 'double-beep' ? doubleBeep(RENDER_SAMPLE_RATE).length / RENDER_SAMPLE_RATE : 0)
    + (lead === 'comlink' ? comlink(RENDER_SAMPLE_RATE).length / RENDER_SAMPLE_RATE : 0);
  const marks: Marks = {
    starts: (lead === 'blip' ? bounds.slice(1) : bounds).map(([start]) => leadSeconds + start / speech.sampleRate),
    seconds: rendered.length / RENDER_SAMPLE_RATE,
  };
  writeFileSync(marksFile(file), JSON.stringify(marks));
  writeFileSync(`${file}.part`, Buffer.from(encodeWav(rendered, RENDER_SAMPLE_RATE)));
  renameSync(`${file}.part`, file);
  prune();
  words?.learnAfter(marks.seconds);
  return file;
}

/** A several-word new term is spoken a little slower than the rest. */
const TERM_RATE = 0.85;

/**
 * A new term of several words ("[new: nuclear norm minimization]", slow reading), spoken so that each word is heard:
 * every word on its own, a little slower, with no tightening of pauses. The silence the model leaves around a
 * word alone comes to about 0.25-0.4 s between words, like a comma; said in one go, or with commas, or only
 * slower, the words ran together with no measurable gap (2026-12-10, the owner: "you read it almost like a single word").
 */
async function distinctTerm(engine: { synth(text: string, rate: number): Promise<{ samples: Float32Array; sampleRate: number }> }, term: string, rate: number): Promise<{ samples: Float32Array; sampleRate: number }> {
  const words: Float32Array[] = [];
  let sampleRate = 22050;
  for (const word of term.split(/\s+/)) {
    const out = await engine.synth(word, rate * TERM_RATE);
    sampleRate = out.sampleRate;
    words.push(trimSilence(out.samples, sampleRate));
  }
  return { samples: joinWithGaps(words, sampleRate, 0), sampleRate };
}

/** "Увага!" on its own, as it opens a notification that interrupts a reading. */
const isAlertWord = (sentence: string) => sentence.normalize('NFD').replace(/\u0301/g, '').toLowerCase().trim() === 'увага!';
const ALERT_EDGE_GAIN = 1.2, ALERT_MIDDLE_GAIN = 0.8, ALERT_PAUSE_MS = 250;

/**
 * The alert word called out: its first and last syllables a little louder than the middle one,
 * and a longer pause after it than between ordinary sentences.
 */
function alertWord(word: Float32Array, sampleRate: number): Float32Array {
  const out = new Float32Array(word.length + Math.round((ALERT_PAUSE_MS / 1000) * sampleRate));
  for (let i = 0; i < word.length; i++) {
    const fromMiddle = Math.abs((2 * i) / word.length - 1); // 1 at both ends, 0 in the middle
    out[i] = word[i] * (ALERT_MIDDLE_GAIN + (ALERT_EDGE_GAIN - ALERT_MIDDLE_GAIN) * Math.pow(fromMiddle, 1.5));
  }
  return out;
}

/**
 * "Where WAS I?" with the loudness of the owner's own recording of it (the second take, 2026-11-19):
 * "was" about twice as loud as the words on either side. Stress alone gets the voice to 1.4 times.
 * The words fall at fixed shares of the phrase: "where" to 0.29, "was" to 0.57, "I" to the end.
 */
function whereWasI(phrase: Float32Array): Float32Array {
  const WHERE = 0.78, WAS = 1.1, I = 0.75, BLEND = 0.06;
  const mix = (a: number, b: number, t: number) => a + (b - a) * (0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t))));
  const out = new Float32Array(phrase.length);
  for (let i = 0; i < phrase.length; i++) {
    const at = i / phrase.length;
    const gain = at < 0.43 ? mix(WHERE, WAS, (at - 0.29 + BLEND / 2) / BLEND) : mix(WAS, I, (at - 0.57 + BLEND / 2) / BLEND);
    out[i] = phrase[i] * gain;
  }
  return out;
}

/**
 * Lines whose melody the voice cannot produce by itself. Each was spoken once by this same voice and
 * then given the melody, loudness and pause of a reference delivery by scripts/shape-line.py, which
 * changes pitch without changing the speed of any word or the colour of the voice. The result is kept
 * in src/node/lines/ and used here in place of a fresh rendering; the effect is applied as usual.
 */
const PREPARED_LINES: Record<string, string> = {
  'nuclear missile ready.': 'nuclear-missile-ready.wav',
  'nuclear launch detected.': 'nuclear-launch-detected.wav',
  'nuclear launch, detected.': 'nuclear-launch-detected.wav',
};

const linesDir = () => join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'node', 'lines'); // dist-cli/say.js sits one folder below the project root

/** Changes when a prepared line that `text` uses is made again, so an older rendering of the text is not reused. */
function preparedStamp(text: string): string {
  return Object.entries(PREPARED_LINES).filter(([words]) => text.toLowerCase().includes(words)).map(([, name]) => {
    try { const s = statSync(join(linesDir(), name)); return `${name}:${s.size}:${Math.round(s.mtimeMs)}`; } catch { return `${name}:none`; }
  }).join(',');
}

function preparedLine(sentence: string): { samples: Float32Array; sampleRate: number } | undefined {
  const name = PREPARED_LINES[sentence.trim().toLowerCase()];
  if (!name) return undefined;
  try {
    const bytes = readFileSync(join(linesDir(), name));
    return decodeWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  } catch { return undefined; } // not prepared on this machine: the voice says it in its own way
}

function prune(): void {
  const files = readdirSync(SPOKEN_DIR).filter((f) => f.endsWith('.wav')).map((f) => ({ f, t: statSync(join(SPOKEN_DIR, f)).mtimeMs }));
  files.sort((a, b) => b.t - a.t);
  for (const { f } of files.slice(SPOKEN_KEEP)) {
    unlinkSync(join(SPOKEN_DIR, f));
    try { unlinkSync(marksFile(join(SPOKEN_DIR, f))); } catch { /* an older phrase without marks */ }
  }
}

/** When each sentence of a rendered phrase begins, and how long the phrase is, in seconds. */
export type Marks = { starts: number[]; seconds: number };
const marksFile = (wav: string) => wav.replace(/\.wav$/, '.json');

export function marksOf(wav: string): Marks | undefined {
  try { return JSON.parse(readFileSync(marksFile(wav), 'utf8')) as Marks; } catch { return undefined; }
}

const PLAYERS: Array<[string, string[]]> = [['paplay', []], ['pw-play', []], ['aplay', ['-q']], ['afplay', []], ['ffplay', ['-nodisp', '-autoexit', '-loglevel', 'quiet']]];

const turn = new Turn(CACHE_DIR);
const POLL_MS = 120;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** True if a reading is being spoken now: an ordinary speaker holds the lock, or the reading script is between paragraphs. */
export function readingInProgress(): boolean {
  const holder = turn.holder();
  if (holder && !holder.priority && holder.pid !== process.pid) return true;
  try {
    process.kill(-Number(readFileSync(join(CACHE_DIR, 'read-aloud.pid'), 'utf8')), 0);
    return true;
  } catch { return false; }
}

/**
 * Play one file when it is this process's turn. An ordinary speaker gives way to a priority
 * request: the player is stopped and the answer is how many seconds had been played. `null`
 * means the file played to its end.
 */
async function playOnce(file: string, priority: boolean): Promise<number | null> {
  while (!turn.take(priority)) await sleep(POLL_MS);
  const release = () => { turn.drop(); };
  const stop = () => { release(); turn.withdraw(); process.exit(143); };
  process.once('exit', release);
  process.once('SIGTERM', stop);
  process.once('SIGINT', stop);
  try {
    for (const [cmd, args] of PLAYERS) {
      const started = Date.now();
      let cut: number | null = null;
      const result = await new Promise<'ok' | 'missing' | 'failed'>((resolve) => {
        const p = spawn(cmd, [...args, file], { stdio: 'ignore' });
        const watch = priority ? undefined : setInterval(() => {
          if (cut !== null || !turn.priorityWaiting()) return;
          cut = (Date.now() - started) / 1000;
          p.kill('SIGTERM');
        }, POLL_MS);
        const done = (r: 'ok' | 'missing' | 'failed') => { clearInterval(watch); resolve(r); };
        p.on('error', () => done('missing'));
        p.on('exit', (code) => done(code === 0 ? 'ok' : 'failed'));
      });
      if (cut !== null) return cut;
      if (result === 'ok') return null;
    }
    throw new Error('No audio player worked (tried paplay, pw-play, aplay, afplay, ffplay).');
  } finally {
    release();
    process.off('exit', release); process.off('SIGTERM', stop); process.off('SIGINT', stop);
  }
}

/** A copy of `file` that begins `from` seconds in, with a short fade-in so the edge does not click. */
function tailFile(file: string, from: number): string {
  const bytes = readFileSync(file);
  const { samples, sampleRate } = decodeWav(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const tail = samples.slice(Math.min(samples.length, Math.max(0, Math.round((from - 0.03) * sampleRate))));
  const fade = Math.min(tail.length, Math.round(0.02 * sampleRate));
  for (let i = 0; i < fade; i++) tail[i] *= i / fade;
  const out = join(SPOKEN_DIR, `tail-${process.pid}.wav`);
  writeFileSync(out, Buffer.from(encodeWav(tail, sampleRate)));
  return out;
}

/** What to do after an interruption: an optional phrase to say first, and where in the file to go on from. `null`: nothing more. */
export type Return = { phrase?: string; from: number } | null;

/**
 * Play a WAV file through the first audio player found on this machine, waiting for its turn.
 * With `priority` (a notification) it takes the speaker from a reading in progress. Without it
 * (a reading), it gives way to a notification and afterwards asks `onInterrupt` how to come back;
 * with no `onInterrupt` it plays the file again from its start.
 */
export async function playFile(file: string, options: { priority?: boolean; onInterrupt?: (cutSeconds: number) => Promise<Return> } = {}): Promise<void> {
  const priority = !!options.priority;
  if (priority) {
    turn.request();
    process.once('exit', () => turn.withdraw());
  }
  let from = 0;
  let tail: string | undefined;
  try {
    for (;;) {
      const cut = await playOnce(from > 0 ? (tail = tailFile(file, from)) : file, priority);
      if (cut === null) return;
      const back = options.onInterrupt ? await options.onInterrupt(from > 0 ? from - 0.03 + cut : cut) : { from: 0 };
      if (!back) return;
      from = back.from;
      // The phrase itself can be cut off by a second notification; it is then said again.
      if (back.phrase) while ((await playOnce(back.phrase, priority)) !== null) { /* again */ }
    }
  } finally {
    if (priority) turn.withdraw();
    if (tail) try { unlinkSync(tail); } catch { /* already gone */ }
  }
}
