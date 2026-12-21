// Sends one control to the message relay (terran-command-center), if one is running; silent otherwise.
//   node relay-send.mjs focus <project>          the owner turns to this project
//   node relay-send.mjs brief <project> yes|no   the owner's answer to "Hear them?"
//   node relay-send.mjs stop | status
// Prints the relay's reply line, or nothing when there is no relay. Always exits 0.
import net from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [op, project, answer] = process.argv.slice(2);
const message = { focus: { op, project }, brief: { op, project, accept: answer === 'yes' }, stop: { op }, status: { op } }[op];
if (!message || (op !== 'stop' && op !== 'status' && !project) || process.env.ADJUTANT_RELAY === 'off') process.exit(0);
const socket = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'adjutant-voice', 'relay.sock');
const conn = net.connect(socket);
conn.setTimeout(3000, () => conn.destroy());
conn.on('error', () => process.exit(0));
conn.on('connect', () => conn.write(`${JSON.stringify(message)}\n`));
conn.on('data', (d) => { process.stdout.write(d); conn.destroy(); });
conn.on('close', () => process.exit(0));
