import { describe, expect, it } from 'vitest';
import { parseSayArgs } from './say-args';

const said = (argv: string[]) => {
  const r = parseSayArgs(argv);
  if (r.kind !== 'say') throw new Error(`expected a line, got ${JSON.stringify(r)}`);
  return r;
};

describe('parseSayArgs', () => {
  it('asks for the usage on -h and --help, wherever they stand before --', () => {
    expect(parseSayArgs(['--help']).kind).toBe('help');
    expect(parseSayArgs(['-h']).kind).toBe('help');
    expect(parseSayArgs(['--blip', 'some words', '--help']).kind).toBe('help');
  });

  it('refuses an unknown option instead of saying it', () => {
    const r = parseSayArgs(['--hlep', 'Hello.']);
    expect(r.kind).toBe('error');
    expect(r.kind === 'error' && r.message).toContain('--hlep');
    expect(parseSayArgs(['--keep', 'x']).kind).toBe('error');   // a narrate.sh option is not a say.js one
  });

  it('refuses a value option with no value', () => {
    expect(parseSayArgs(['Hello.', '--topic']).kind).toBe('error');
  });

  it('says a line that starts with -- after a -- separator', () => {
    expect(said(['--plain', '--', '--help shows the usage.']).text).toBe('--help shows the usage.');
    expect(said(['--', '--blip', 'x']).text).toBe('--blip x');
    expect(said(['--', '--blip']).switches.size).toBe(0);
  });

  it('takes the values of options, so they are not part of the text', () => {
    const r = said(['--origin', 'owner', '--kind', 'progress', '--task', 'build', '--blip', 'Build started.']);
    expect(r.text).toBe('Build started.');
    expect(r.values).toEqual({ '--origin': 'owner', '--kind': 'progress', '--task': 'build' });
    expect(r.switches).toEqual(new Set(['--blip']));
  });

  it('accepts what every caller passes', () => {
    // read-aloud.sh, narrate.sh, the VS Code extension, the relay speaker, shape-line.py
    expect(said(['--origin', 'owner', '--no-play', '--double-beep', '--link', '#rate=1&pitch=0', '--', 'Text.']).text).toBe('Text.');
    expect(said(['--origin', 'owner', '--kind', 'reading', '--blip', '--topic', 'the plan', 'Text.']).values['--topic']).toBe('the plan');
    expect(said(['--priority', '--link', '#x=1', '--variant', 'b', '--position', '/tmp', '--', 'Done.']).switches.has('--priority')).toBe(true);
    expect(said(['--priority', '--alert', '--variant', 'a', '--comlink', '--topic', 't', '--position', '/p', '--origin', 'peer', '--', 'Hi.']).values['--origin']).toBe('peer');
    expect(said(['--no-play', '--out', '/tmp/x.wav', 'Line.', '--tail-blip', '--plain']).text).toBe('Line.');
    expect(said(['--session', 's1', 'Text.']).values['--session']).toBe('s1');
  });

  it('keeps words that only start with a dash or are dashes', () => {
    expect(said(['-5 degrees', '---', '-', 'ok']).text).toBe('-5 degrees --- - ok');
  });
});
