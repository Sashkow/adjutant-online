import { execFileSync } from 'node:child_process';
import { basename, join } from 'node:path';
import net from 'node:net';
import { CACHE_DIR } from './speak';

/**
 * Hands a line to the message relay (the terran-command-center project), if one is running.
 * The relay listens on a Unix socket in the cache folder; a sender writes one JSON object and a
 * newline, and reads one JSON reply line. No socket, a refused connection, or ADJUTANT_RELAY=off
 * mean "no relay": the caller speaks the line itself, as it always has.
 */
export const RELAY_SOCKET = join(CACHE_DIR, 'relay.sock');

export type Tagged = {
  text: string;
  project: string;
  session: string;
  kind: 'answer' | 'reading' | 'progress' | 'conclusion' | 'alert';
  task?: string;
  origin: 'owner' | 'peer';
  time: number;
  variant?: string;
  lead?: string;
  topic?: string;
  position?: string;
};

/** The project of a working folder: the base name of its git top-level folder, else of the folder. */
export function projectOf(folder: string): string {
  try {
    const top = execFileSync('git', ['-C', folder, 'rev-parse', '--show-toplevel'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    if (top) return basename(top);
  } catch { /* not a git folder */ }
  return basename(folder);
}

/** True if the relay took the line (it will speak, hold or discard it), false if there is no relay. */
export function sendToRelay(message: Tagged, socket = RELAY_SOCKET): Promise<boolean> {
  if (process.env.ADJUTANT_RELAY === 'off') return Promise.resolve(false);
  return new Promise((done) => {
    let connected = false;
    const conn = net.connect(socket);
    const finish = (took: boolean): void => { conn.destroy(); done(took); };
    conn.setTimeout(3000, () => finish(connected));   // connected but no reply: assume it was taken, to avoid saying it twice
    conn.once('error', () => finish(false));
    conn.once('connect', () => { connected = true; conn.write(`${JSON.stringify(message)}\n`); });
    let reply = '';
    conn.on('data', (chunk) => {
      reply += chunk.toString();
      if (!reply.includes('\n')) return;
      try { finish(JSON.parse(reply.split('\n')[0]).status !== 'error'); } catch { finish(false); }
    });
  });
}
