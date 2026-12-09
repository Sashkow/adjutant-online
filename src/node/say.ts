import { copyFileSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { applyVariant } from '../effect/params';
import { splitSentences } from '../tts/text';
import { isUkrainian } from '../tts/uk/runs';
import { resumePlan, returnPhrase, withAlert } from './interrupt';
import { CACHE_DIR, marksOf, playFile, readingInProgress, renderToFile, settingsFromLink, type Return } from './speak';

/**
 * Speak text in the voice from the command line:
 *   node dist-cli/say.js [--link <page address with settings>] [--out file.wav] [--no-play] [--blip | --double-beep | --comlink | --plain] [--tail-blip]
 *                        [--priority] [--alert] [--topic <subject>] [--variant a|b|c|d] [--position <folder>] <text...>
 * --blip opens with the short between-paragraphs blip in place of the intro tone, for a piece that
 * continues an earlier one. --double-beep opens with a two-tone "com-link" beep, for the start of a reading.
 * --comlink opens with the briefing's com-link blip, for a report of many transmissions.
 * --plain opens with no sound at all (a line of a slow reading). --tail-blip ends with the paragraph blip after the
 * last word. A "[new]" in the text sounds the blip before the words after it (a new term, slow reading);
 * "[new: several words]" also says those words one by one, so each is heard.
 * --priority (a notification) takes the speaker from a reading in progress; the reading comes back afterwards.
 * --alert, with --priority, opens with "Priority alert!" ("Увага!" for Ukrainian) if a reading was interrupted.
 * --variant shifts the voice by a named offset (pitch, voice size, doubling), to tell sessions apart.
 * --topic names what the text is about, for the words that lead back into it after an interruption.
 * --origin owner|peer says which kind of turn the text comes from; it is recorded for a message relay and
 * changes nothing about playback.
 * --position is the working folder of the session the text comes from (default: this folder); relative file
 * paths in the text are said relative to it ("at this location", "directly below our position").
 */
const args = process.argv.slice(2);
const take = (flag: string): string | undefined => {
  const i = args.indexOf(flag);
  return i < 0 ? undefined : args.splice(i, 2)[1];
};
const link = take('--link');
const out = take('--out');
const topic = take('--topic');
const variant = take('--variant');
const position = take('--position') ?? process.cwd();
const origin = take('--origin') === 'peer' ? 'peer' : 'owner';
const FLAGS = ['--no-play', '--blip', '--double-beep', '--comlink', '--plain', '--tail-blip', '--priority', '--alert'];
const noPlay = args.includes('--no-play');
const priority = args.includes('--priority');
const lead = args.includes('--blip') ? 'blip' : args.includes('--double-beep') ? 'double-beep' : args.includes('--comlink') ? 'comlink' : args.includes('--plain') ? 'plain' : 'intro';
const tailBlip = args.includes('--tail-blip');
let text = args.filter((a) => !FLAGS.includes(a)).join(' ');
if (priority && args.includes('--alert') && readingInProgress()) text = withAlert(text, isUkrainian(text));

/** The last few notifications exactly as they sounded (the rendered file and its words), for checking the voice. */
const RECENT_DIR = join(CACHE_DIR, 'recent-notifications');
const RECENT_KEEP = 5;
function keepNotification(file: string, words: string): void {
  try {
    mkdirSync(RECENT_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    copyFileSync(file, join(RECENT_DIR, `${stamp}.wav`));
    writeFileSync(join(RECENT_DIR, `${stamp}.txt`), `${words}\n`);
    const stamps = [...new Set(readdirSync(RECENT_DIR).map((f) => f.replace(/\.(wav|txt)$/, '')))].sort();
    for (const old of stamps.slice(0, Math.max(0, stamps.length - RECENT_KEEP))) {
      rmSync(join(RECENT_DIR, `${old}.wav`), { force: true });
      rmSync(join(RECENT_DIR, `${old}.txt`), { force: true });
    }
  } catch { /* keeping a copy must never stop the notification */ }
}

/** Counts interruptions across readings, so the return phrases take turns. */
function nextTurn(): number {
  const file = join(CACHE_DIR, 'return-turn');
  let n = 0;
  try { n = Number(readFileSync(file, 'utf8')) || 0; } catch { /* first time */ }
  try { writeFileSync(file, String(n + 1)); } catch { /* the count is only for variety */ }
  return n;
}

/** The origin of the latest line, for a message relay (none runs yet). */
function recordOrigin(words: string): void {
  try {
    mkdirSync(CACHE_DIR, { recursive: true });
    writeFileSync(join(CACHE_DIR, 'last-origin.json'), JSON.stringify({ origin, text: words, time: Date.now() / 1000 }));
  } catch { /* the tag is only for a relay */ }
}

try {
  recordOrigin(text);
  let shown = -1;
  const settings = applyVariant(settingsFromLink(link), variant);
  const file = await renderToFile(text, settings, (loaded, total) => {
    const pct = Math.floor((100 * loaded) / total / 10) * 10;
    if (pct !== shown) process.stderr.write(`Downloading the voice model… ${shown = pct}%\n`);
  }, lead, position, tailBlip);
  if (out) copyFileSync(file, out);
  if (priority && !noPlay) keepNotification(file, text);
  if (!noPlay) {
    // Prepared while the notification speaks, so the reading can come back as soon as it ends.
    const onInterrupt = async (cut: number): Promise<Return> => {
      const marks = marksOf(file);
      const plan = marks ? resumePlan(marks.starts, marks.seconds, cut) : { kind: 'restart' as const };
      const note = (what: string) => process.stderr.write(`interrupted ${cut.toFixed(1)} s in: ${what}\n`);
      if (plan.kind === 'done') { note('nearly over, nothing repeated'); return null; }
      if (plan.kind === 'restart') { note('starting the paragraph again'); return { from: 0 }; }
      const words = returnPhrase(plan.kind, topic, isUkrainian(splitSentences(text)[0] ?? text), nextTurn());
      note(`"${words}" then from ${plan.from.toFixed(1)} s`);
      return { from: plan.from, phrase: await renderToFile(words, settings, () => {}, 'blip', position) };
    };
    await playFile(file, { priority, onInterrupt });
  }
  process.exit(0);
} catch (e) {
  process.stderr.write(`${e instanceof Error ? e.message : String(e)}\n`);
  process.exit(1);
}
