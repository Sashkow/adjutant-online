import net from 'node:net';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { projectOf, sendToRelay, type Tagged } from './relay';

const line: Tagged = { text: 'Tests running.', project: 'ari', session: 's1', kind: 'progress', task: 'refactor', origin: 'owner', time: 1 };
const dirs: string[] = [];
const sock = () => { const d = mkdtempSync(join(tmpdir(), 'relay-')); dirs.push(d); return join(d, 'relay.sock'); };
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); delete process.env.ADJUTANT_RELAY; });

describe('sendToRelay', () => {
  it('returns false when no relay listens, so the caller speaks', async () => {
    expect(await sendToRelay(line, sock())).toBe(false);
  });

  it('hands the line over as one JSON line and counts held or queued as taken', async () => {
    const path = sock();
    let got = '';
    const server = net.createServer((c) => c.on('data', (d) => { got += d; c.write('{"status":"held"}\n'); }));
    await new Promise<void>((r) => server.listen(path, r));
    expect(await sendToRelay(line, path)).toBe(true);
    server.close();
    expect(JSON.parse(got)).toMatchObject({ text: 'Tests running.', project: 'ari', kind: 'progress', task: 'refactor' });
    expect(got.endsWith('\n')).toBe(true);
  });

  it('does not count an error reply as taken', async () => {
    const path = sock();
    const server = net.createServer((c) => c.on('data', () => c.write('{"status":"error","error":"x"}\n')));
    await new Promise<void>((r) => server.listen(path, r));
    expect(await sendToRelay(line, path)).toBe(false);
    server.close();
  });

  it('is off with ADJUTANT_RELAY=off', async () => {
    process.env.ADJUTANT_RELAY = 'off';
    expect(await sendToRelay(line, sock())).toBe(false);
  });
});

describe('projectOf', () => {
  it('names a folder by its git top-level folder', () => {
    expect(projectOf(join(process.cwd(), 'src', 'node'))).toBe(projectOf(process.cwd()));
  });
  it('falls back to the folder name outside git', () => {
    const d = mkdtempSync(join(tmpdir(), 'plain-')); dirs.push(d);
    expect(projectOf(d)).toBe(d.split('/').pop());
  });
});
