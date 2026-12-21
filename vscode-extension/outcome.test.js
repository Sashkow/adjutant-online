import { describe, expect, it } from 'vitest';
import outcome from './outcome.js';

const { accept, guard, lineFor, judge, isTrouble } = outcome;
const stub = (out) => async () => ({ out });

describe('outcome judging', () => {
  it('accepts a reply only when it is exactly one class word', () => {
    expect(accept('research')).toBe('research');
    expect(accept(' Upgrade.\n')).toBe('upgrade');
    expect(accept('forces')).toBe('forces');
    expect(accept('none')).toBe('');
    expect(accept('This is a report, so research.')).toBe('');
    expect(accept('research\nupgrade')).toBe('');
    expect(accept('')).toBe('');
  });
  it('drops a trouble class when the message states no failure', () => {
    expect(guard('base', 'Everything is fine and the tests pass.')).toBe('');
    expect(guard('forces', 'Done.')).toBe('');
    expect(guard('forces', 'The new test is still failing.')).toBe('forces');
    expect(guard('base', 'Twelve tests that passed before this change now fail.')).toBe('base');
    expect(guard('upgrade', 'Done.')).toBe('upgrade');
  });
  it('has the four lines', () => {
    expect(lineFor('research')).toBe('Research complete.');
    expect(lineFor('upgrade')).toBe('Upgrade complete.');
    expect(lineFor('forces')).toBe('Your forces are under attack.');
    expect(lineFor('base')).toBe('Your base is under attack.');
    expect(lineFor('')).toBe('');
    expect(isTrouble('base') && isTrouble('forces') && !isTrouble('upgrade')).toBe(true);
  });
  it('judges with a stubbed call', async () => {
    expect(await judge('Implemented the fix and the tests pass.', { call: stub('upgrade') })).toBe('upgrade');
    expect(await judge('The new test is still failing.', { call: stub('forces') })).toBe('forces');
    expect(await judge('Twelve tests that passed before this change now fail.', { call: stub('base') })).toBe('base');
    expect(await judge('I am checking the failing tests now.', { call: stub('none') })).toBe('');
  });
  it('gives no line when the call fails, is missing, or answers oddly', async () => {
    expect(await judge('Done.', { call: async () => ({ error: 'exit code 1' }) })).toBe('');
    expect(await judge('Done.', { call: async () => ({ error: 'no', missing: true }) })).toBe('');
    expect(await judge('Done.', { call: async () => { throw new Error('boom'); } })).toBe('');
    expect(await judge('Done.', { call: stub('It looks like a report.') })).toBe('');
  });
  it('gives no line for a regression the message does not state', async () => {
    expect(await judge('All good, shipped it.', { call: stub('base') })).toBe('');
  });
  it('leaves Ukrainian and empty messages alone, without a call', async () => {
    const call = async () => { throw new Error('should not be called'); };
    expect(await judge('Я оновив файл і зібрав проєкт.', { call })).toBe('');
    expect(await judge('', { call })).toBe('');
  });
});

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import messages from './messages.js';
import hook from './hook.js';

const { decide, readMark, writeMark, sweep, halfFull, windowFor } = outcome;
const { announce } = messages;

describe('outcome wording', () => {
  it('puts the line after the opening words and before the sentence', () => {
    expect(announce('The parser drops a token.', { source: 'shop api', line: 'Research complete.' })).toBe('Message from shop api. Research complete. The parser drops a token.');
    expect(announce('Two tests fail.', { alert: true, source: 'shop api', line: 'Your base is under attack.' })).toBe('Message from shop api. Your base is under attack. Two tests fail.');
  });
  it('gives Ukrainian text no game line', () => {
    expect(announce('Готово.', { source: 'shop api', line: 'Research complete.' })).toBe('Повідомлення від проєкту shop api. Готово.');
  });
  it('decides the line and the alert', () => {
    expect(decide('research')).toEqual({ line: 'Research complete.', alert: false, trouble: '' });
    expect(decide('research', { question: true })).toEqual({ line: '', alert: true, trouble: '' });
    expect(decide('base', { question: true }).line).toBe('Your base is under attack.');
    expect(decide('forces')).toEqual({ line: 'Your forces are under attack.', alert: true, trouble: 'forces' });
    expect(decide('')).toEqual({ line: '', alert: false, trouble: '' });
  });
  it('does not repeat a trouble line twice in a row', () => {
    expect(decide('forces', { last: 'forces' })).toEqual({ line: '', alert: true, trouble: 'forces' });
    expect(decide('base', { last: 'forces' }).line).toBe('Your base is under attack.');
    expect(decide('upgrade', { last: 'forces' }).trouble).toBe('');
  });
  it('remembers the trouble per session and sweeps old marks', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'outcome-'));
    writeMark(dir, 'abc', 'forces');
    expect(readMark(dir, 'abc')).toBe('forces');
    expect(readMark(dir, 'other')).toBe('');
    writeMark(dir, 'abc', '');
    expect(readMark(dir, 'abc')).toBe('');
    writeMark(dir, 'old', 'x');
    sweep(dir, Date.now() + 8 * 24 * 3600 * 1000);
    expect(fs.readdirSync(dir)).toEqual([]);
  });
});

describe('context warning', () => {
  it('knows when the context is half full', () => {
    expect(halfFull(101_000, 200_000)).toBe(true);
    expect(halfFull(90_000, 200_000)).toBe(false);
    expect(halfFull(undefined)).toBe(false);
  });
  it('takes the large window for a session already above the configured one', () => {
    expect(windowFor(250_000, 200_000)).toBe(1_000_000);
    expect(halfFull(250_000, 200_000)).toBe(false);
    expect(halfFull(500_000, 200_000)).toBe(true);
  });
  it('reads the last usage record of a transcript', () => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ctx-')), 't.jsonl');
    const rec = (u) => JSON.stringify({ type: 'assistant', message: { usage: u } });
    fs.writeFileSync(file, [rec({ input_tokens: 1, cache_read_input_tokens: 10, cache_creation_input_tokens: 5 }), JSON.stringify({ type: 'user' }), rec({ input_tokens: 2, cache_read_input_tokens: 60_000, cache_creation_input_tokens: 41_000 }), JSON.stringify({ type: 'user' })].join('\n'));
    expect(hook.contextTokens(file)).toBe(101_002);
    expect(hook.contextTokens(path.join(os.tmpdir(), 'no-such-file.jsonl'))).toBeUndefined();
    fs.writeFileSync(file, JSON.stringify({ type: 'user' }));
    expect(hook.contextTokens(file)).toBeUndefined();
  });
});
