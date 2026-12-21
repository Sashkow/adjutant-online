import { appendFileSync, copyFileSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { applyVariant } from '../effect/params';
import { splitSentences } from '../tts/text';
import { isUkrainian } from '../tts/uk/runs';
import { resumePlan, returnPhrase, withAlert } from './interrupt';
import { projectOf, sendToRelay } from './relay';
import { parseSayArgs } from './say-args';
import { CACHE_DIR, marksOf, playFile, readingInProgress, renderToFile, settingsFromLink, type Return } from './speak';

/**
 * Speak text in the voice from the command line:
 *   node dist-cli/say.js [--link <page address with settings>] [--out file.wav] [--no-play] [--blip | --double-beep | --comlink | --plain] [--tail-blip]
 *                        [--priority] [--alert] [--topic <subject>] [--variant a|b|c|d] [--position <folder>] <text...>
 * Text after a "--" is all text, so a line that starts with "--" can be said. -h or --help prints the usage
 * and says nothing; any other unknown "--word" is refused (see say-args.ts).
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
 * --kind answer|reading|progress|conclusion|alert, --task <key> and --session <id> tag the line for a message
 * relay; when one is running (see relay.ts) the line goes to it and is not played here. Without --kind a
 * priority line is a conclusion (an alert with --alert) and any other is an answer. ADJUTANT_RELAY=off
 * keeps the line here.
 * --position is the working folder of the session the text comes from (default: this folder); relative file
 * paths in the text are said relative to it ("at this location", "directly below our position").
 */
const USAGE = `Speaks text in the Adjutant voice.
  node dist-cli/say.js [options] <text...>
  node dist-cli/say.js [options] -- <text that starts with "--">
Options:
  --blip | --double-beep | --comlink | --plain   the opening sound (default: the intro tone)
  --tail-blip            the paragraph blip after the last word
  --priority [--alert]   a notification: takes the speaker from a reading; --alert opens with "Priority alert!"
                         only if it cuts into a reading
  --topic <subject>      what the text is about, for the words that lead back after an interruption
  --variant a|b|c|d      shift the voice, to tell sessions apart
  --position <folder>    the folder relative file paths are said from (default: this folder)
  --link <address>       voice settings from a page address
  --out <file.wav>       also write the sound to a file; --no-play prepares it without playing
  --kind answer|reading|progress|conclusion|alert, --task <key>, --session <id>, --origin owner|peer
                         tags for a message relay (ADJUTANT_RELAY=off keeps the line here)
  -h, --help             this text; nothing is said
An unknown option is refused and nothing is said.
`;
const args = process.argv.slice(2);
const parsed = parseSayArgs(args);

/**
 * Caller trace (temporary, to find who makes the voice say a stray word: the "help" sound, 2026-12-21).
 * One line per call in read-aloud.calls.log beside the installed spell scripts, the same log read-aloud.sh
 * and narrate.sh write: time, arguments, the text alone (no option values), working folder, session
 * variables and the parent process chain.
 */
function traceCall(): void {
  try {
    const log = process.env.ADJUTANT_TRACE_LOG ?? join(process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), '.claude'), 'skills', 'spell', 'scripts', 'read-aloud.calls.log');
    try { if (statSync(log).size > 4 * 1024 * 1024) renameSync(log, `${log}.1`); } catch { /* no log yet */ }
    const cmdline = (pid: number): string => readFileSync(`/proc/${pid}/cmdline`, 'utf8').split(/[\0\n\t]/).join(' ').trim().slice(0, 200);
    let chain = `[${process.pid}] ${cmdline(process.pid)}`;
    let pid = process.pid;
    for (let i = 0; i < 6 && pid > 1; i++) {
      pid = Number(readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /s, '').split(' ')[1]);
      if (!pid) break;
      chain += ` <- [${pid}] ${cmdline(pid)}`;
    }
    const env = process.env;
    const session = [env.ADJUTANT_SESSION, env.CLAUDE_CODE_SESSION_ID && `cc=${env.CLAUDE_CODE_SESSION_ID}`, env.CLAUDE_SESSION_ID && `cs=${env.CLAUDE_SESSION_ID}`].filter(Boolean).join(' ');
    const shown = parsed.kind === 'say' ? parsed.text : parsed.kind === 'help' ? '(usage printed, nothing said)' : `(refused: ${parsed.message})`;
    const text = shown.replace(/\n/g, ' ⏎ ').replace(/\t/g, ' ').slice(0, 120);
    appendFileSync(log, `${new Date().toISOString()}\tsay.js\targs=${JSON.stringify(args).slice(0, 400)}\ttext=${text}\tcwd=${process.cwd()}\tsession=${session}${env.ADJUTANT_RELAY ? ` relay=${env.ADJUTANT_RELAY}` : ''}\tchain=${chain}\n`);
  } catch { /* the trace must never stop the voice */ }
}
traceCall();
if (parsed.kind === 'help') { process.stdout.write(USAGE); process.exit(0); }
if (parsed.kind === 'error') { process.stderr.write(`say.js: ${parsed.message}\n${USAGE}`); process.exit(2); }
const { values, switches } = parsed;
const link = values['--link'];
const out = values['--out'];
const topic = values['--topic'];
const variant = values['--variant'];
const position = values['--position'] ?? process.cwd();
const kindFlag = values['--kind'];
const task = values['--task'];
const session = values['--session'] ?? process.env.ADJUTANT_SESSION ?? process.env.CLAUDE_CODE_SESSION_ID ?? '';
const origin = values['--origin'] === 'peer' ? 'peer' : 'owner';
const noPlay = switches.has('--no-play');
const priority = switches.has('--priority');
const alert = switches.has('--alert');
const lead = switches.has('--blip') ? 'blip' : switches.has('--double-beep') ? 'double-beep' : switches.has('--comlink') ? 'comlink' : switches.has('--plain') ? 'plain' : 'intro';
const tailBlip = switches.has('--tail-blip');
let text = parsed.text;
const spoken = text;
if (priority && alert && readingInProgress()) text = withAlert(text, isUkrainian(text));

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

const KINDS = ['answer', 'reading', 'progress', 'conclusion', 'alert'] as const;
const kind = (KINDS as readonly string[]).includes(kindFlag ?? '') ? (kindFlag as (typeof KINDS)[number]) : priority ? (alert ? 'alert' : 'conclusion') : 'answer';

try {
  recordOrigin(text);
  // A message relay, if one runs, decides when and whether this line is spoken.
  if (!noPlay && !out && await sendToRelay({
    text: spoken, project: projectOf(position), session, kind, task, origin, time: Date.now(), variant,
    lead: lead === 'intro' ? undefined : lead, topic, position,
  })) process.exit(0);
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
