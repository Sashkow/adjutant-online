/**
 * The command line of say.js. Options may stand anywhere before the text (callers put them first, but
 * the speaker has always accepted them anywhere); everything after a "--" is text, so a line that really
 * starts with "--" can still be said. -h or --help asks for the usage. Any other word that looks like an
 * option ("--word") and is not one is refused: it was once spoken aloud as a word ("help", 2026-12-20).
 */
export const VALUE_OPTIONS = ['--link', '--out', '--topic', '--variant', '--position', '--kind', '--task', '--session', '--origin'] as const;
export const SWITCHES = ['--no-play', '--blip', '--double-beep', '--comlink', '--plain', '--tail-blip', '--priority', '--alert'] as const;

export type SayArgs =
  | { kind: 'help' }
  | { kind: 'error'; message: string }
  | { kind: 'say'; values: Partial<Record<(typeof VALUE_OPTIONS)[number], string>>; switches: Set<string>; text: string };

const looksLikeOption = (a: string): boolean => /^--[A-Za-z]/.test(a);

export function parseSayArgs(argv: readonly string[]): SayArgs {
  const values: Partial<Record<(typeof VALUE_OPTIONS)[number], string>> = {};
  const switches = new Set<string>();
  const words: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--') { words.push(...argv.slice(i + 1)); break; }
    if (a === '-h' || a === '--help') return { kind: 'help' };
    if ((VALUE_OPTIONS as readonly string[]).includes(a)) {
      if (i + 1 >= argv.length) return { kind: 'error', message: `${a} needs a value` };
      values[a as (typeof VALUE_OPTIONS)[number]] = argv[++i];
    } else if ((SWITCHES as readonly string[]).includes(a)) switches.add(a);
    else if (looksLikeOption(a)) return { kind: 'error', message: `unknown option ${a} (nothing was said; to say a line that starts with "--", put -- before it)` };
    else words.push(a);
  }
  return { kind: 'say', values, switches, text: words.join(' ') };
}
