/** Pure text and sample helpers for delivery shaping. Unit-tested in Node. */

export const MAX_CHARS = 1000;

export type TextCheck =
  | { ok: true; text: string }
  | { ok: false; reason: 'empty' | 'too-long' };

export function checkText(raw: string): TextCheck {
  const text = raw.trim();
  if (!text) return { ok: false, reason: 'empty' };
  if (raw.length > MAX_CHARS) return { ok: false, reason: 'too-long' };
  return { ok: true, text };
}

/** Split into sentences at . ! ? … followed by whitespace, and at line breaks. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…]["')\]]?)\s+|\n+/)
    .map((s) => s.trim())
    .filter((s) => /[\p{L}\p{N}]/u.test(s));
}

/**
 * Strip near-silence from both ends, leaving a short pad. Engines add their own
 * variable padding; removing it makes the configured sentence gap the real gap.
 */
/**
 * Sentences in speaking order, with a flag on each one that opens a new
 * paragraph (a line break in the text). The first sentence is never flagged.
 */
export function splitParagraphs(text: string): { sentences: string[]; startsParagraph: boolean[] } {
  const sentences: string[] = [];
  const startsParagraph: boolean[] = [];
  for (const paragraph of text.split(/\n+/)) {
    splitSentences(paragraph).forEach((s, i) => {
      startsParagraph.push(i === 0 && sentences.length > 0);
      sentences.push(s);
    });
  }
  return { sentences, startsParagraph };
}

/** Stands for "[new]" once the text is being prepared: the paragraph blip goes before the words that follow it. */
export const NEW_TERM = '\uE000';
/** Around the words of a "[new: several words]" term: they are spoken one by one, distinctly. */
export const TERM_OPEN = '\uE001';
export const TERM_CLOSE = '\uE002';
const NEW_TERM_WRITTEN = /\s*\[new\]\s*/gi;
const NEW_TERM_SPAN = /\s*\[new:\s*([^\]]+?)\s*\]/gi;

/**
 * The text with each written "[new]" marker turned into NEW_TERM, and each "[new: words]" into NEW_TERM and the
 * words between TERM_OPEN and TERM_CLOSE, all of which the speech preparation leaves alone.
 */
export const markNewTerms = (text: string): string => text
  .replace(NEW_TERM_SPAN, (_, words: string) => ` ${NEW_TERM}${TERM_OPEN}${words}${TERM_CLOSE}`)
  .replace(NEW_TERM_WRITTEN, ` ${NEW_TERM}`).trim();

/**
 * Sentences split again at each NEW_TERM, so a new term starts its own piece with the paragraph blip in the gap
 * before it (slow reading: the tone comes before the term, to call attention to it). `leadBlip` says that the
 * very first piece is marked, so the speech itself should open with the blip.
 */
export function splitAtNewTerms(sentences: string[], startsParagraph: boolean[]): { sentences: string[]; blipBefore: boolean[]; leadBlip: boolean; distinct: boolean[] } {
  const out: string[] = [];
  const blipBefore: boolean[] = [];
  const distinct: boolean[] = [];
  let leadBlip = false;
  sentences.forEach((sentence, i) => {
    sentence.split(NEW_TERM).forEach((part, j) => {
      // A "[new: words]" term is a piece of its own, so it can be spoken word by word.
      const pieces = part.split(TERM_CLOSE).flatMap((p) => {
        const at = p.indexOf(TERM_OPEN);
        if (at < 0) return [{ words: p, term: false }];
        return [{ words: p.slice(0, at), term: false }, { words: p.slice(at + 1), term: true }];
      });
      pieces.forEach(({ words: raw, term }, k) => {
        const words = raw.trim();
        if (!/[\p{L}\p{N}]/u.test(words)) return;
        const marked = j > 0 && pieces.slice(0, k).every((p) => !/[\p{L}\p{N}]/u.test(p.words));
        if (out.length === 0) leadBlip = marked;
        blipBefore.push(out.length > 0 && (marked || (startsParagraph[i] && j === 0 && k === 0)));
        distinct.push(term);
        out.push(words);
      });
    });
  });
  return { sentences: out, blipBefore, leadBlip, distinct };
}

/**
 * Spellings for the voice model only. The model leaves a long silence inside
 * some words; a spelling that sounds the same to a listener avoids it.
 * "upgrade": the p-g pair came out as "up", 185 ms of silence, "grade".
 * "slash": two in a row ("slash slash") came out as a breathy "ph"; "slaash" is clear (listening test, 2026-11-30). A zero-width space after "slash" keeps the old spelling, for the scrambled-path joke.
 */
const RESPELLINGS: Array<[RegExp, string]> = [[/\bupgrad/gi, 'ubgrad'], [/\bslash(?!\u200b)/gi, 'slaash']];

/**
 * Fixed lines whose words the voice's dictionary stresses wrongly. Each is given as phonemes for the
 * whole line, approved by the owner by ear on 2026-12-18: "research" stressed on its first syllable;
 * "upgrade" with a clear "p" and the stress on "up" only; "energy" and "minerals" stressed on the
 * second syllable, with the vowel of "urgent". Only a sentence that is exactly the line is changed;
 * the same words inside another sentence are left to the dictionary and to RESPELLINGS. The phonemes
 * belong to this voice model: a new voice means listening to the four lines again.
 */
const LINE_PRONUNCIATIONS: Record<string, string> = {
  'research complete': 'ɹˈiːsɜːtʃ kəmplˈiːt',
  'upgrade complete': 'ˈʌp ɡɹeɪd kəmplˈiːt',
  'not enough energy': 'nɑːt ɪnˈʌf ɛnˈɜːdʒi',
  'not enough minerals': 'nɑːt ɪnˈʌf mɪnˈɜːlz',
};

/** The phonemes of a sentence that is exactly one of the fixed lines, whatever its capitals and closing mark. */
export function linePronunciation(sentence: string): string | undefined {
  const key = sentence.trim().replace(/[.!?…]+$/, '').replace(/\s+/g, ' ').toLowerCase();
  return Object.hasOwn(LINE_PRONUNCIATIONS, key) ? LINE_PRONUNCIATIONS[key] : undefined;
}

/** The text as the voice model should be given it. Keeps a leading capital. */
export function respell(text: string): string {
  let out = text;
  for (const [pattern, spoken] of RESPELLINGS) {
    out = out.replace(pattern, (found) => (found[0] === found[0].toUpperCase() ? spoken[0].toUpperCase() + spoken.slice(1) : spoken));
  }
  return out;
}

export function trimSilence(samples: Float32Array, sampleRate: number, threshold = 0.004): Float32Array {
  let start = 0;
  let end = samples.length;
  while (start < end && Math.abs(samples[start]) < threshold) start++;
  while (end > start && Math.abs(samples[end - 1]) < threshold) end--;
  const pad = Math.round(sampleRate * 0.01);
  return samples.subarray(Math.max(0, start - pad), Math.min(samples.length, end + pad));
}

/**
 * Shorten the silences inside a sentence. Slowing this voice down stretches its
 * pauses along with its words, so a slow, deliberate pace arrives chopped into
 * fragments; the reference speaks slowly but in long unbroken phrases.
 *
 * `flow` 0 leaves the audio alone; 1 tightens the most. Word gaps shrink towards
 * a short breath and clause pauses are capped, with a small crossfade at each cut.
 */
export function tightenPauses(samples: Float32Array, sampleRate: number, flow: number): Float32Array {
  if (flow <= 0 || samples.length === 0) return samples;
  const f = Math.min(1, flow);
  const frame = Math.max(1, Math.round(sampleRate * 0.005));
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return samples;
  // About 29 dB under the peak: catches the soft, breathy pause this voice leaves at a comma.
  const quietBelow = 0.035 * peak;
  const frames = Math.floor(samples.length / frame);
  const quiet = new Uint8Array(frames);
  for (let k = 0; k < frames; k++) {
    let m = 0;
    for (let i = k * frame; i < (k + 1) * frame; i++) m = Math.max(m, Math.abs(samples[i]));
    quiet[k] = m < quietBelow ? 1 : 0;
  }

  const keep = 0.045 * sampleRate; // every pause keeps at least this much
  const cap = (0.26 + 0.5 * (1 - f)) * sampleRate; // longest pause allowed
  const shrink = 1 - 0.7 * f; // how much of the rest survives
  const fade = Math.round(0.004 * sampleRate);

  const pieces: Float32Array[] = [];
  let from = 0;
  let k = 0;
  while (k < frames) {
    if (!quiet[k]) { k++; continue; }
    let end = k;
    while (end < frames && quiet[end]) end++;
    const start = k * frame;
    const length = (end - k) * frame;
    // Leave the edges of the sentence and very short gaps (stop consonants) alone.
    if (k > 0 && end < frames && length > 0.11 * sampleRate) {
      const target = Math.round(Math.min(cap, keep + (length - keep) * shrink));
      const cut = length - target;
      if (cut > 2 * fade) {
        const cutFrom = start + Math.round(target / 2);
        const head = samples.slice(from, cutFrom);
        for (let i = 0; i < fade && i < head.length; i++) head[head.length - 1 - i] *= i / fade;
        pieces.push(head);
        from = cutFrom + cut;
        // Fade the resumed audio in; it is near-silent here, so this only removes clicks.
        const resume = samples.slice(from, Math.min(samples.length, from + fade));
        for (let i = 0; i < resume.length; i++) resume[i] *= i / fade;
        pieces.push(resume);
        from += resume.length;
      }
    }
    k = end;
  }
  if (pieces.length === 0) return samples;
  pieces.push(samples.subarray(from));
  const out = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) { out.set(p, at); at += p.length; }
  return out;
}

/** Where each sentence sits in the audio that joinWithGaps returns: [start, end) in samples. */
export function sentenceBounds(chunks: Float32Array[], sampleRate: number, gapMs: number): Array<[number, number]> {
  const gap = Math.max(0, Math.round((gapMs / 1000) * sampleRate));
  const out: Array<[number, number]> = [];
  let at = 0;
  for (const c of chunks) {
    out.push([at, at + c.length]);
    at += c.length + gap;
  }
  return out;
}

const BLIP_HZ = 3044;
const BLIP_SECONDS = 0.11;
/** Silence between the blip and the next words: the game's paragraph beeps leave 0.19-0.35 s, 0.28 s typically. Set
 *  above that because the effect's echo carries the blip on and words fade in: 0.36 s here measures 0.28 s after the
 *  effect, the same way the game was measured (2026-11-17). */
export const BLIP_AFTER_SECONDS = 0.36;

/**
 * Concatenate sentence audio with `gapMs` of silence between sentences.
 * `blipLevel` above 0 puts a short, quiet tone into a gap, ending BLIP_AFTER_SECONDS before the next words (in the
 * middle of a gap too short for that) (level
 * is relative to the loudness of the speech): in every gap, or, when
 * `blipBefore` is given, only in the gap before the chunks it flags, which is
 * how the page marks paragraph ends. The tone is generated, not recorded.
 */
export function joinWithGaps(chunks: Float32Array[], sampleRate: number, gapMs: number, blipLevel = 0, blipBefore?: boolean[]): Float32Array {
  const gap = Math.max(0, Math.round((gapMs / 1000) * sampleRate));
  const total = chunks.reduce((n, c) => n + c.length, 0) + gap * Math.max(0, chunks.length - 1);
  const out = new Float32Array(total);
  const blip = Math.round(BLIP_SECONDS * sampleRate);
  let level = 0;
  if (blipLevel > 0 && gap >= 2.5 * blip) {
    let e = 0, n = 0;
    for (const c of chunks) for (const v of c) if (Math.abs(v) > 0.01) { e += v * v; n++; }
    level = n ? blipLevel * Math.sqrt(e / n) * Math.SQRT2 : 0;
  }
  let at = 0;
  chunks.forEach((c, i) => {
    if (i > 0) {
      if (level > 0 && (blipBefore?.[i] ?? true)) {
        const after = Math.round(BLIP_AFTER_SECONDS * sampleRate);
        const start = at + (gap >= blip + after ? gap - blip - after : Math.round((gap - blip) / 2));
        const edge = 0.004 * sampleRate;
        for (let j = 0; j < blip; j++) {
          const fade = Math.min(1, j / edge, (blip - j) / edge);
          out[start + j] = level * fade * Math.sin((2 * Math.PI * BLIP_HZ * j) / sampleRate);
        }
      }
      at += gap;
    }
    out.set(c, at);
    at += c.length;
  });
  return out;
}

/** Scale so the loudest sample sits at `target`. Engines differ in level; the effect chain expects a consistent one. */
export function normalisePeak(samples: Float32Array, target = 0.9): Float32Array {
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  if (peak < 1e-4) return samples;
  const k = target / peak;
  return samples.map((v) => v * k);
}

// ---------------------------------------------------------------------------
// Speakable paths. A path read as written reaches the phonemizer as slashes, dots and glued
// names, and the voice effect blurs whatever it guessed. These functions turn each path in the
// text into a short phrase in the Adjutant's location manner:
//   "Goliath repair bay located in sector 4."  ->  "Picture file Mirror by Uday Nakade, located in
//   the backgrounds folder of the system shared files."
// ---------------------------------------------------------------------------

let wordRank: Map<string, number> | null = null;

/** One- and two-letter parts of a split must be one of these; "re" or "dj" would split real words ("rephrase"). */
const SMALL_WORDS = new Set(['by', 'of', 'to', 'in', 'on', 'at', 'is', 'it', 'or', 'an', 'as', 'be', 'do', 'go', 'if', 'no', 'so', 'up', 'we', 'my', 'me', 'he', 'us', 'js']);
/** A short part must sit next to words of at least this many letters: "mirror by", not "present at ions". */
const SMALL_NEIGHBOUR = 5;

/** The English words used to split glued names, most common first. Parsed from `words.txt.gz` once. */
export function setWordList(words: string[]): void {
  wordRank = new Map(words.map((w, i) => [w, i]));
}

export const hasWordList = (): boolean => wordRank !== null;

/** Lower-case letters of a glued run, split into listed words at the lowest total cost; null if no split uses only listed words. */
function segment(run: string): string[] | null {
  if (!wordRank) return null;
  const n = run.length;
  const norm = Math.log(wordRank.size);
  const best: number[] = new Array(n + 1).fill(Infinity);
  const from: number[] = new Array(n + 1).fill(-1);
  best[0] = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(0, i - 20); j < i; j++) {
      const rank = wordRank.get(run.slice(j, i));
      const word = run.slice(j, i);
      if (rank === undefined || best[j] === Infinity || (word.length <= 2 && !SMALL_WORDS.has(word))) continue;
      const cost = best[j] + Math.log((rank + 1) * norm) + 1;
      if (cost < best[i]) { best[i] = cost; from[i] = j; }
    }
  }
  if (best[n] === Infinity) return null;
  const parts: string[] = [];
  for (let i = n; i > 0; i = from[i]) parts.unshift(run.slice(from[i], i));
  if (parts.length < 2) return null;
  const sound = parts.every((w, k) => w.length > 2 || ((parts[k - 1]?.length ?? SMALL_NEIGHBOUR) >= SMALL_NEIGHBOUR && (parts[k + 1]?.length ?? SMALL_NEIGHBOUR) >= SMALL_NEIGHBOUR));
  return sound ? parts : null;
}

/**
 * A file or folder name as words: split at separators, digit/letter boundaries and case changes;
 * acronyms of up to four capitals are spaced so the voice spells them; a glued lower-case run of
 * seven or more letters that is not a word is split into listed words, if every part is listed.
 */
export function splitName(name: string): string {
  const spaced = name
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d)/g, '$1 $2')
    .replace(/(\d)([A-Za-z])/g, '$1 $2');
  return spaced
    .split(/[^A-Za-z0-9]+/)
    .filter(Boolean)
    .map((token) => {
      if (/^[A-Z]{2,4}$/.test(token)) return token.split('').join(' ');
      const lower = token.toLowerCase();
      if (/^[a-zA-Z]{7,}$/.test(token) && !wordRank?.has(lower)) {
        const parts = segment(lower);
        if (parts) {
          const joined = parts.join(' ');
          return token[0] === token[0].toUpperCase() ? joined[0].toUpperCase() + joined.slice(1) : joined;
        }
      }
      return token;
    })
    .join(' ');
}

const titleCase = (words: string): string => words.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

/** A folder's name as a spoken project name: "adjutant-online" -> "Adjutant Online". */
export const projectName = (folderName: string): string => titleCase(splitName(folderName));

const KINDS: Record<string, string[]> = {
  'Picture file': ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg'],
  'Sound recording': ['wav', 'mp3', 'ogg', 'flac'],
  'Video file': ['mp4', 'webm', 'mkv'],
  'P D F document': ['pdf'],
  'Markdown document': ['md'],
  'Text file': ['txt'],
  'Word document': ['docx'],
  'TypeScript file': ['ts', 'tsx'],
  'JavaScript file': ['js', 'mjs', 'cjs', 'jsx'],
  'Python script': ['py'],
  'Shell script': ['sh'],
  'Settings file': ['json', 'yaml', 'yml', 'toml'],
  'Table file': ['csv'],
  'Web page': ['html'],
  'Style sheet': ['css'],
  'Archive': ['zip', 'tar', 'gz', 'xpi', 'vsix'],
  'Log file': ['log'],
};
const KIND_OF = new Map<string, string>(Object.entries(KINDS).flatMap(([kind, exts]) => exts.map((e) => [e, kind] as [string, string])));

/** Well-known names, said by their role alone. */
const EXACT_NAMES: Record<string, string> = {
  'package.json': 'Package settings file',
  'readme.md': 'Read-me file',
  'license': 'Licence file',
  'skill.md': 'Skill file',
  '.gitignore': 'Git ignore list',
  'makefile': 'Make file',
  'dockerfile': 'Docker file',
};

/** Words that end in ".js" without being a file ("Node.js"). */
const BRAND_JS = new Set(['node', 'next', 'nuxt', 'vue', 'three', 'express', 'ember', 'backbone', 'alpine', 'chart', 'd3', 'p5', 'socket', 'react', 'angular', 'knockout']);

const baseOf = (p: string): string => p.replace(/\/+$/, '').split('/').pop() ?? '';
const dirOf = (p: string): string => p.replace(/\/+$/, '').replace(/\/?[^/]*$/, '') || (p.startsWith('/') ? '/' : '');
const extOf = (base: string): string => (base.lastIndexOf('.') > 0 ? base.slice(base.lastIndexOf('.') + 1).toLowerCase() : '');
const spellOut = (letters: string): string => letters.toUpperCase().split('').join(' ');
const upFirst = (s: string): string => (s ? s[0].toUpperCase() + s.slice(1) : s);

export interface PathContext {
  /** The home folder, for "~" and "your home folder". */
  home?: string;
  /** The working folder of the session that is speaking or whose notification this is: "our position". */
  position?: string;
  /** Projects the speaker knows, with the name to say. */
  projects?: Array<{ root: string; name: string }>;
  /** Whether a path names a folder, when the caller can look (a path without an extension is a folder otherwise). */
  isFolder?: (path: string) => boolean | undefined;
  /** Leave out the larger place; used when the result would be too long. */
  short?: boolean;
}

/** Fixed names for system folders; "~" stands for the home folder. First, the longest match wins. */
const PLACES: Array<[string, string]> = [
  ['/usr/share', 'the system shared files'],
  ['/etc', 'the system settings'],
  ['/tmp', 'the temporary files'],
  ['/var/log', 'the system logs'],
  ['/usr/bin', 'the installed programs'],
  ['/usr/local/bin', 'the installed programs'],
  ['~/.cache', 'your cache folder'],
  ['~/.config', 'your settings folder'],
];

const within = (path: string, dir: string): boolean => path === dir || path.startsWith(dir === '/' ? '/' : dir + '/');

function join(dir: string, rel: string): string {
  const out: string[] = dir.split('/').filter(Boolean);
  for (const part of rel.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

/** How a path is said; the kind and name come first, then the place. */
function describe(token: string, ctx: PathContext): string {
  const home = ctx.home?.replace(/\/+$/, '') || '~';
  const trailing = token.endsWith('/') && token.length > 1;
  const base = baseOf(token);
  const lowerBase = base.toLowerCase();
  const ext = extOf(base);
  const exact = EXACT_NAMES[lowerBase];
  const isPlainFile = !!exact || ext !== '';
  const folderItem = trailing || (!isPlainFile && ctx.isFolder?.(token) !== false);

  // What the item is called.
  let said: string;
  if (folderItem) {
    said = `${upFirst(splitName(base))} folder`;
  } else if (exact) {
    said = exact;
  } else if (ext) {
    const stem = base.slice(0, base.lastIndexOf('.')).replace(/\.tar$/i, '');
    const kind = KIND_OF.get(ext) ?? (ext.length <= 4 ? `${spellOut(ext)} file` : `${upFirst(ext)} file`);
    said = `${kind} ${splitName(stem)}`;
  } else {
    said = `File ${splitName(base)}`;
  }

  // Where it is.
  const absolute = token.startsWith('/') || token.startsWith('~/') || token === '~';
  const isRelative = !absolute;
  const position = ctx.position?.replace(/\/+$/, '') || undefined;
  const abs = token.startsWith('~/') ? home + token.slice(1) : absolute ? token : position ? join(position, token) : token;
  const absDir = abs.replace(/\/+$/, ''); // the item itself, without a closing slash
  const holder = dirOf(absDir); // the folder that holds the item

  const places = PLACES.map(([dir, name]) => [dir.startsWith('~') ? home + dir.slice(1) : dir, name] as [string, string]);
  const projects = (ctx.projects ?? []).map((p) => ({ root: p.root.replace(/\/+$/, ''), name: p.name }));
  const projectOf = (path: string) => projects.filter((p) => within(path, p.root)).sort((a, b) => b.root.length - a.root.length)[0];
  const inPosition = !!position && abs.startsWith('/') && within(holder, position);

  // Relative places, from "our position".
  if (position && abs.startsWith('/')) {
    if (inPosition) {
      if (holder === position) return `${said}, located at this location`;
      const depth = holder.slice(position.length + 1).split('/').length;
      const folder = `the ${splitName(baseOf(holder))} folder`;
      return `${said}, located in ${folder}, ${depth === 1 ? 'directly below our position' : 'beneath this area'}`;
    }
    const parentOfPosition = dirOf(position);
    if (isRelative && !folderItem) {
      if (holder === parentOfPosition) return `${said}, located just outside our position`;
      if (dirOf(holder) === parentOfPosition && holder !== '/') return `${said}, located in the adjacent ${splitName(baseOf(holder))} folder`;
    }
    const mine = projectOf(position);
    if (mine && within(holder, mine.root) && holder !== mine.root) {
      return `${said}, located in the ${splitName(baseOf(holder))} folder, within our defensive perimeter`;
    }
  }

  // No position: a relative path is said by its own folder.
  if (isRelative && !abs.startsWith('/')) {
    const parts = token.split('/').filter((p) => p && p !== '.' && p !== '..');
    const folders = parts.slice(0, -1);
    if (folders.length === 0) return said;
    return `${said}, located in the ${splitName(folders[folders.length - 1])} folder`;
  }

  // Absolute places. A file directly in a named place needs no folder.
  const rootHolder = projects.find((p) => p.root === holder);
  if (rootHolder) return `${said}, located in ${rootHolder.name} root`;
  const placeHere = places.filter(([dir]) => dir === holder)[0];
  if (placeHere) return `${said}, located in ${placeHere[1]}`;
  if (holder === home || holder === '~') return `${said}, located in your home folder`;
  if (holder === '/' || holder === '') return `${said}, located at the top of the file system`;

  if (folderItem) {
    // "Backgrounds folder, located in the system shared files": place the holder itself.
    const place = placeOf(holder);
    return `${said}, located in ${place ?? `the ${splitName(baseOf(holder))} folder`}`;
  }

  const folder = `the ${splitName(baseOf(holder))} folder`;
  if (ctx.short) return `${said}, located in ${folder}`;
  const above = dirOf(holder);
  const place = placeOf(above);
  return `${said}, located in ${folder}${place ? ` of ${place}` : ''}`;

  /** The larger place named by `dir`, or null when it is only a folder. */
  function placeOf(dir: string): string | null {
    const project = projectOf(dir);
    if (project) return dir === project.root ? `${project.name} root` : `the ${project.name} project`;
    const match = places.filter(([p]) => within(dir, p)).sort((a, b) => b[0].length - a[0].length)[0];
    if (match) return match[1];
    if (dir === home || dir === '~') return 'your home folder';
    if (dir === '/' || dir === '') return null;
    return `the ${splitName(baseOf(dir))} folder`;
  }
}

/** Looks like a path: anchored, or with a slash and a known extension, or a bare file name. */
function isPathToken(t: string): boolean {
  if (/:\/\//.test(t) || t.includes('//') || !/^[\w.\-@+~%/]+$/.test(t)) return false;
  const base = baseOf(t);
  const known = KIND_OF.has(extOf(base)) || base.toLowerCase() in EXACT_NAMES;
  if (/^(\/|~\/|\.\/|\.\.\/)/.test(t)) {
    if (t.slice(1).includes('/') || t.endsWith('/')) return /[A-Za-z]/.test(t);
    return known || PLACES.some(([dir]) => dir === t); // "/clear" is a command, "/tmp" is a folder
  }
  if (t.includes('/')) return known && /^[^/]/.test(t);
  if (!known) return false;
  const stem = base.slice(0, base.lastIndexOf('.'));
  if (!stem && base.toLowerCase() !== '.gitignore') return false;
  if (extOf(base) === 'js' && BRAND_JS.has(stem.toLowerCase())) return false;
  return /^[A-Za-z0-9._\-@+]+$/.test(t) && /[A-Za-z]/.test(stem || base);
}

/** True when the text holds something `speakPaths` would change; lets callers load the word list only then. */
export function hasPath(text: string): boolean {
  return /\S+/.test(text) && text.split(/\s+/).some((raw) => isPathToken(trimToken(raw).core));
}

function trimToken(raw: string): { lead: string; core: string; trail: string } {
  const lead = raw.match(/^["'`(\[<]+/)?.[0] ?? '';
  let core = raw.slice(lead.length);
  let trail = '';
  const strip = () => {
    const m = core.match(/[.,;:!?)\]}"'`>]+$/);
    if (m) { trail = m[0] + trail; core = core.slice(0, -m[0].length); }
  };
  strip();
  const line = core.match(/:\d+(:\d+)?$/);
  if (line) { core = core.slice(0, -line[0].length); strip(); }
  return { lead, core, trail };
}

/**
 * Replace every file path in `text` with a spoken phrase. Lines with Cyrillic letters are left
 * alone (Ukrainian is not handled yet), and so is everything that is not clearly a path.
 */
export function speakPaths(text: string, context: PathContext = {}): string {
  return text
    .split('\n')
    .map((line) =>
      /[\u0400-\u04FF]/.test(line)
        ? line
        : line.replace(/\S+/g, (piece) => {
            const { lead, core, trail } = trimToken(piece);
            return isPathToken(core) ? `${lead}${describe(core, context)}${trail}` : piece;
          }),
    )
    .join('\n');
}

// ---------------------------------------------------------------------------
// Speakable numbers. espeak reads digits one way whatever the context; the Adjutant reads them by
// context ("Sixteen outland stations", "sector four", "Experiment two two seven three", "T two
// eighty"). Every number left in English text is turned into words here. Zero is always "zero":
// "oh" belongs to clock times only.
// ---------------------------------------------------------------------------

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES: Array<[number, string]> = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];
/** Largest value said as one number; anything longer is read one digit at a time. */
const MAX_CARDINAL = 999_999_999_999;

/** A whole number in words, American style, with no "and": 128 -> "one hundred twenty-eight". */
export function cardinal(n: number): string {
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${cardinal(n % 100)}` : ''}`;
  for (const [size, name] of SCALES) {
    if (n >= size) {
      const rest = n % size;
      return `${cardinal(Math.floor(n / size))} ${name}${rest ? ` ${cardinal(rest)}` : ''}`;
    }
  }
  return String(n);
}

const ORDINAL_END: Record<string, string> = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };

/** 22 -> "twenty-second". */
export function ordinal(n: number): string {
  const words = cardinal(n);
  const cut = Math.max(words.lastIndexOf(' '), words.lastIndexOf('-')) + 1;
  const last = words.slice(cut);
  const said = ORDINAL_END[last] ?? (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return words.slice(0, cut) + said;
}

/** "2273" -> "two two seven three". */
export function digits(s: string): string {
  return s.replace(/\D/g, '').split('').map((d) => ONES[Number(d)]).join(' ');
}

/** 2026 -> "twenty twenty-six", 1998 -> "nineteen ninety-eight", 2009 -> "two thousand nine". */
export function year(n: number): string {
  if (n >= 2000 && n <= 2009) return n === 2000 ? 'two thousand' : `two thousand ${ONES[n - 2000]}`;
  const hi = Math.floor(n / 100);
  const lo = n % 100;
  return `${cardinal(hi)} ${lo === 0 ? 'hundred' : lo < 10 ? `zero ${ONES[lo]}` : cardinal(lo)}`;
}

/** An integer written with digits (commas allowed) as words. */
function wholeWords(s: string): string {
  const plain = s.replace(/,/g, '');
  return plain.length > 12 || Number(plain) > MAX_CARDINAL ? digits(plain) : cardinal(Number(plain));
}

/** Two digits as a pair: "80" -> "eighty", "08" -> "zero eight". */
const pairWords = (s: string): string => (s[0] === '0' ? digits(s) : cardinal(Number(s)));

/** Letters said one by one: "mp" -> "M P". */
const spellLetters = (s: string): string => s.toUpperCase().split('').join(' ');

const LABEL_WORDS = new Set(['experiment', 'issue', 'ticket', 'port', 'pull', 'request', 'pr', 'build', 'run', 'job', 'process', 'pid', 'id', 'number', 'no', 'commit', 'test', 'subject', 'sector', 'gate', 'code', 'version', 'release']);
const YEAR_WORDS = new Set(['in', 'since', 'by', 'from', 'until', 'before', 'after', 'of']);
const RATIO_NEXT = new Set(['passed', 'failed', 'done', 'complete', 'completed', 'of']);
const UNITS: Record<string, [string, string]> = {
  ms: ['milliseconds', 'millisecond'], s: ['seconds', 'second'], sec: ['seconds', 'second'], min: ['minutes', 'minute'], h: ['hours', 'hour'],
  kb: ['kilobytes', 'kilobyte'], mb: ['megabytes', 'megabyte'], gb: ['gigabytes', 'gigabyte'], tb: ['terabytes', 'terabyte'], px: ['pixels', 'pixel'],
};
const CURRENCY: Record<string, [string, string]> = { $: ['dollars', 'dollar'], '€': ['euros', 'euro'], '£': ['pounds', 'pound'] };
const FRACTION_DENOMINATORS: Record<number, [string, string]> = { 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'] };

interface NumberContext {
  /** The word before, without punctuation, as written. */
  prev?: string;
  /** True when `prev` is the first word of its sentence. */
  prevOpens: boolean;
  /** The word after, lower case, without punctuation. */
  next?: string;
}

/** How one word holding digits is said, or null to leave it alone (times, dates, anything with slashes or colons). */
function readNumberToken(core: string, ctx: NumberContext): string | null {
  const prev = ctx.prev?.toLowerCase();
  let m: RegExpMatchArray | null;

  const ratio = core.match(/^(\d+)\/(\d+)$/);
  if (ratio) {
    const a = Number(ratio[1]);
    const b = Number(ratio[2]);
    if (b > 0 && b <= 4 && b >= 2 && !(ctx.next && RATIO_NEXT.has(ctx.next))) {
      const [one, many] = FRACTION_DENOMINATORS[b];
      return `${wholeWords(ratio[1])} ${a === 1 ? one : many}`;
    }
    if ((ctx.next && RATIO_NEXT.has(ctx.next)) || b > a) return `${wholeWords(ratio[1])} of ${wholeWords(ratio[2])}`;
    return `${wholeWords(ratio[1])} over ${wholeWords(ratio[2])}`;
  }
  if (/[:/]/.test(core) || /^\d{4}-\d{2}-\d{2}/.test(core)) return null;

  // 1. Commit hash: the first four characters, spelled.
  if (/^[0-9a-f]{7,40}$/i.test(core) && /\d/.test(core) && /[a-f]/i.test(core)) {
    return core.slice(0, 4).split('').map((c) => (/\d/.test(c) ? ONES[Number(c)] : c.toUpperCase())).join(' ');
  }
  // 4. Versions (checked before glued letters so that "v2" is a version).
  if ((m = core.match(/^(v?)(\d+(?:\.\d+)*)$/)) && (m[1] === 'v' || (core.match(/\./g)?.length ?? 0) >= 2)) {
    return (m[1] ? 'version ' : '') + m[2].split('.').map(wholeWords).join(' point ');
  }
  // 3. Letter code, dash, 3-4 digits: "T-280" -> "T two eighty".
  if ((m = core.match(/^([A-Z]{1,3})-(\d{3,4})$/))) {
    const d = m[2];
    return `${spellLetters(m[1])} ${d.length === 3 ? `${digits(d[0])} ${pairWords(d.slice(1))}` : `${pairWords(d.slice(0, 2))} ${pairWords(d.slice(2))}`}`;
  }
  // 2. Letters glued to digits: "MP3" -> "M P three".
  if ((m = core.match(/^([A-Za-z]+)(\d+)$/))) {
    return `${m[1].length <= 3 ? spellLetters(m[1]) : m[1]} ${digits(m[2])}`;
  }
  // 5. Leading zero.
  if (/^0\d+$/.test(core)) return digits(core);
  // 6. Long ID after a label word or a capitalised name.
  if (/^\d{4,}$/.test(core) && prev && (LABEL_WORDS.has(prev) || (!ctx.prevOpens && /^\p{Lu}\p{Ll}+$/u.test(ctx.prev ?? '')))) return digits(core);
  // 7. Year after a preposition.
  if (/^\d{4}$/.test(core) && prev && YEAR_WORDS.has(prev) && Number(core) >= 1100 && Number(core) <= 2099) return year(Number(core));
  // 10. Range.
  if ((m = core.match(/^(\d+)[-–](\d+)$/))) return `${wholeWords(m[1])} to ${wholeWords(m[2])}`;

  // 11-13. Ordinals, decimals, plain numbers, with sign, money and suffix.
  if ((m = core.match(/^([+\-−]?)([$€£]?)(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d+))?([A-Za-z%]*)$/))) {
    const [, sign, money, whole, decimal, suffix] = m;
    const value = Number(whole.replace(/,/g, ''));
    const exactlyOne = value === 1 && decimal === undefined;
    const signWord = sign === '+' ? 'plus ' : sign ? 'minus ' : '';
    const lower = suffix.toLowerCase();
    if (/^(st|nd|rd|th)$/.test(lower) && !money && decimal === undefined && whole.length <= 12) return signWord + ordinal(value);
    let said = wholeWords(whole);
    if (money && decimal?.length === 2) {
      const cents = Number(decimal);
      const [many, one] = CURRENCY[money];
      return `${signWord}${said} ${exactlyOne ? one : many}${cents ? ` ${cardinal(cents)} cents` : ''}${suffix ? ` ${suffix}` : ''}`;
    }
    if (decimal !== undefined) said += ` point ${digits(decimal)}`;
    if (money) said += ` ${CURRENCY[money][exactlyOne ? 1 : 0]}`;
    if (suffix === '%') said += ' percent';
    else if (lower === 'k') said += ' thousand';
    else if (suffix && UNITS[lower]) said += ` ${UNITS[lower][exactlyOne ? 1 : 0]}`;
    else if (suffix) said += ` ${suffix}`;
    return signWord + said;
  }

  // Anything else: every run of digits becomes words, the rest stays as written.
  return core.replace(/\d+/g, (run) => ` ${wholeWords(run)} `).replace(/\s+/g, ' ').trim();
}

const LEAD = /^["'`(\[<{]+/;
const TRAIL = /[.,;:!?)\]}"'`>]+$/;
const bareWord = (raw: string): string => raw.replace(LEAD, '').replace(TRAIL, '');

function numbersInLine(line: string): string {
  const parts = line.split(/(\s+)/);
  const original = [...parts];
  const at = parts.map((p, i) => (i % 2 === 0 && p !== '' ? i : -1)).filter((i) => i >= 0);
  at.forEach((pos, k) => {
    const raw = original[pos];
    const lead = raw.match(LEAD)?.[0] ?? '';
    const afterLead = raw.slice(lead.length);
    const trail = afterLead.match(TRAIL)?.[0] ?? '';
    const core = afterLead.slice(0, afterLead.length - trail.length);
    if (!/\d/.test(core)) return;
    const prevRaw = k > 0 ? original[at[k - 1]] : undefined;
    const before = k > 1 ? original[at[k - 2]] : undefined;
    const said = readNumberToken(core, {
      prev: prevRaw === undefined ? undefined : bareWord(prevRaw),
      prevOpens: k === 1 || (before !== undefined && /[.!?]["')\]]*$/.test(before)),
      next: k + 1 < at.length ? bareWord(original[at[k + 1]]).toLowerCase() : undefined,
    });
    if (said !== null) parts[pos] = lead + said + trail;
  });
  return parts.join('');
}

/**
 * Replace every number in `text` with the words the Adjutant would say, chosen by the number's
 * shape and its neighbours. Times and dates (colons, `2026-12-01`) are left for the times step;
 * lines with Cyrillic letters are left alone.
 */
export function speakNumbers(text: string): string {
  return text
    .split('\n')
    .map((line) => (/[Ѐ-ӿ]/.test(line) || !/\d/.test(line) ? line : numbersInLine(line)))
    .join('\n');
}

/**
 * "Kyiv", and "Kiev" too, is said by the Ukrainian voice as "Ки́їв", stressed on the first syllable, never
 * "kee-EV". The English voice ran every English spelling of it ("Kiyeev", "Kih-yeev", "Kihyeev") into one
 * syllable; the owner chose the Ukrainian word by ear (2026-12-21). It is done before the text is split by
 * language, so the word goes to the Ukrainian voice.
 */
export function speakKyiv(text: string): string {
  return text.replace(/\bK(?:yiv|iev)\b/gi, 'Ки\u0301їв');
}

/**
 * The text as it is given to the voice: paths become phrases, then numbers become words. The limit
 * applies to what was typed; when the path phrases alone pass it, the larger place is left out.
 */
export function prepareSpeech(text: string, context: PathContext = {}): string {
  let spoken = speakPaths(text, context);
  if (spoken.length > MAX_CHARS && !context.short) spoken = speakPaths(text, { ...context, short: true });
  return speakKyiv(speakNumbers(spoken));
}
