'use strict';
const vscode = require('vscode');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { taskMessage, commandMessage, claudeMessage, program, failed, asksQuestion, sourceName, announce } = require('./messages');
const hook = require('./hook');
const { rephrase, WORK_DIR: REPHRASE_DIR } = require('./rephrase');

/** Events older than this are stale (VS Code was closed when they happened). */
const EVENT_MAX_AGE_MS = 60_000;
/** A window whose workspace does not contain the Claude session's folder waits this long, so the right window can speak first. */
const FOREIGN_WINDOW_DELAY_MS = 700;
const MAX_QUEUE = 3;

let log;
let queue = [];
let speaking = false;
let warned = false;

const config = () => vscode.workspace.getConfiguration('adjutantVoice');

function cliPath() {
  const set = config().get('cliPath');
  if (set) return set;
  try { return require('./default-cli.json').cli; } catch { return ''; }
}

/**
 * `asIs` skips the rewording step and the opening words (the voice test, which is about the sound).
 * `alert` marks a failure or a question: it opens with "Priority alert from <source>!"; anything
 * else opens with "Message from <source>.". `source` says which project or session it is about.
 * `peer` is true for a turn that another session started; only then does the voice take a variant (part 6 of the
 * change focus-phrase-set-apart sets it; nothing does yet, so no variant is used).
 * `folder` is that session's working folder: file paths in the text are said relative to it.
 */
function say(text, asIs = false, alert = false, source = '', peer = '', folder = '') {
  if (!config().get('enabled')) return;
  log.appendLine(`say: ${text}`);
  queue.push({ text, asIs, alert, source, peer, folder });
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE); // a burst: keep the latest
  void drain();
}

async function drain() {
  if (speaking) return;
  speaking = true;
  while (queue.length) {
    const item = queue.shift();
    const worded = await clearer(item);
    const error = await run(item.asIs ? worded : announce(worded, item), item.peer ? item.source : '', item.folder);
    if (error) {
      log.appendLine(`error: ${error}`);
      if (!warned) {
        warned = true;
        void vscode.window.showWarningMessage(`Adjutant Voice could not speak: ${error}`, 'Show Log').then((pick) => pick && log.show());
      }
    }
  }
  speaking = false;
}

/** The same project always sounds the same: a voice variant chosen by its name. '' (the default voice) when the source is unknown. */
function variantFor(source) {
  if (!source) return '';
  let h = 0;
  for (const ch of source.toLowerCase()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return 'abcd'[h % 4];
}

/** The wording to speak: reworded for the voice by a model call, or the original if that is off or fails. */
async function clearer({ text, asIs }) {
  if (asIs || !config().get('rephrase')) return text;
  const result = await rephrase(text, { claudePath: config().get('claudePath'), model: config().get('rephraseModel') });
  log.appendLine(result.note ? `not reworded (${result.note})` : `reworded: ${result.text}`);
  return result.text;
}

/**
 * Runs the speaker program; resolves to an error message, or '' on success. A notification has
 * priority over a reading in progress: the reading stops, and comes back when this has been said.
 */
function run(text, source = '', folder = '') {
  return new Promise((resolve) => {
    const cli = cliPath();
    if (!cli || !fs.existsSync(cli)) return resolve(`speaker program not found at "${cli}". Run "npm run build:cli" in the Adjutant Online project or set adjutantVoice.cliPath.`);
    const link = config().get('voiceLink');
    const variant = config().get('variants') ? variantFor(source) : ''; // `source` is empty unless sessions are talking to each other
    const args = [cli, '--priority', ...(link ? ['--link', link] : []), ...(variant ? ['--variant', variant] : []), ...(folder ? ['--position', folder] : []), text];
    const child = spawn(config().get('nodePath') || 'node', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (d) => { stderr += d; });
    child.on('error', (e) => resolve(e.message));
    child.on('exit', (code) => resolve(code === 0 ? '' : stderr.trim().split('\n').pop() || `exit code ${code}`));
  });
}

/** The first folder open in this window: the working folder of a task or command with no better answer. */
const workspaceFolder = () => (vscode.workspace.workspaceFolders || [])[0]?.uri.fsPath || '';

// ---- VS Code tasks -------------------------------------------------------

const taskStarts = new Map();
let runningTasks = 0;
let lastTaskEnd = 0;

function watchTasks(context) {
  context.subscriptions.push(
    vscode.tasks.onDidStartTaskProcess((e) => { taskStarts.set(e.execution, Date.now()); runningTasks++; }),
    vscode.tasks.onDidEndTaskProcess((e) => {
      const started = taskStarts.get(e.execution) ?? Date.now();
      taskStarts.delete(e.execution);
      runningTasks = Math.max(0, runningTasks - 1);
      lastTaskEnd = Date.now();
      const seconds = (Date.now() - started) / 1000;
      if (config().get('tasks') && seconds >= config().get('minimumSeconds')) say(taskMessage(e.execution.task.name, e.exitCode, seconds), false, failed(e.exitCode), sourceName({ project: windowProject() }), '', workspaceFolder());
    }),
  );
}

// ---- Terminal commands (shell integration) --------------------------------

const commandStarts = new WeakMap();

function watchTerminal(context) {
  if (!vscode.window.onDidEndTerminalShellExecution) return;
  context.subscriptions.push(
    vscode.window.onDidStartTerminalShellExecution((e) => commandStarts.set(e.execution, Date.now())),
    vscode.window.onDidEndTerminalShellExecution((e) => {
      const started = commandStarts.get(e.execution);
      if (started === undefined || !config().get('terminalCommands')) return;
      const seconds = (Date.now() - started) / 1000;
      // A task's own terminal reports its command too; the task announcement covers it.
      if (runningTasks > 0 || Date.now() - lastTaskEnd < 2000) return;
      if (seconds < config().get('minimumSeconds')) return;
      const line = e.execution.commandLine?.value ?? '';
      if (config().get('ignoreCommands').includes(program(line))) return;
      say(commandMessage(line, e.exitCode, seconds), false, failed(e.exitCode), sourceName({ project: windowProject(), terminal: e.terminal?.name }), '', e.terminal?.shellIntegration?.cwd?.fsPath || workspaceFolder());
    }),
  );
}

// ---- Claude Code ----------------------------------------------------------

/** This window's project, as its title bar names it. */
function windowProject() {
  const name = (vscode.workspace.name || '').replace(/\s*\((Workspace|Робоча область)\)\s*$/i, '');
  return name || (vscode.workspace.workspaceFolders || [])[0]?.name || '';
}

/** The name of this window's project folder that contains `dir`, or '' if none does. */
function projectOf(dir) {
  const folder = !!dir && (vscode.workspace.workspaceFolders || []).find((f) => dir === f.uri.fsPath || dir.startsWith(f.uri.fsPath + path.sep));
  return folder ? folder.name : '';
}

function inWorkspace(dir) {
  return !!dir && (vscode.workspace.workspaceFolders || []).some((f) => dir === f.uri.fsPath || dir.startsWith(f.uri.fsPath + path.sep));
}

function handleEvent(file) {
  let event;
  try {
    if (Date.now() - fs.statSync(file).mtimeMs > EVENT_MAX_AGE_MS) { fs.unlinkSync(file); return; }
    event = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch { return; } // already taken by another window, or not complete yet
  const claim = () => {
    const mine = `${file}.claimed-${process.pid}`;
    try { fs.renameSync(file, mine); fs.unlinkSync(mine); } catch { return; } // another window spoke
    if (!config().get('claude') || event.hook_event_name !== 'Stop') return;
    if (event.cwd === REPHRASE_DIR) return; // the rewording call itself; announcing it would loop
    // The turn that started a reading aloud: announcing it would interrupt that reading.
    if (hook.takeQuiet(event.cwd)) { log.appendLine('quiet: this turn started a reading'); return; }
    // A turn that another session started is never announced, with or without voice mode: the session that
    // asked reports the exchange once, when the reply arrives.
    const peer = hook.peerOfTurn(event.transcript_path);
    if (!hook.announcesTurn(peer)) { log.appendLine(`quiet: turn started by ${peer.name || 'another session'}; the asking session reports it`); return; }
    // A turn whose length cannot be worked out is announced, so nothing long goes unreported.
    const seconds = hook.turnSeconds(event.transcript_path);
    if (!peer && seconds !== undefined && seconds < config().get('minimumSeconds')) { // a message from a session is always reported
      log.appendLine(`quiet: Claude turn took ${Math.round(seconds)} s`);
      return;
    }
    const message = event.last_assistant_message || hook.lastAssistantText(event.transcript_path);
    const source = sourceName({ project: projectOf(event.cwd), folder: event.cwd, topic: hook.sessionTopic(event.transcript_path) });
    say(claudeMessage(message), false, asksQuestion(message), source, '', event.cwd);
  };
  if (inWorkspace(event.cwd)) claim();
  else setTimeout(claim, FOREIGN_WINDOW_DELAY_MS);
}

function watchClaude(context) {
  fs.mkdirSync(hook.EVENTS_DIR, { recursive: true });
  const seen = new Set();
  const scan = () => {
    let names = [];
    try { names = fs.readdirSync(hook.EVENTS_DIR); } catch { return; }
    for (const name of names) {
      if (!name.endsWith('.json') || seen.has(name)) continue;
      seen.add(name);
      handleEvent(path.join(hook.EVENTS_DIR, name));
    }
    if (seen.size > 500) seen.clear();
  };
  scan();
  let watcher;
  try { watcher = fs.watch(hook.EVENTS_DIR, scan); } catch { /* fall back to the timer alone */ }
  const timer = setInterval(scan, 3000);
  context.subscriptions.push({ dispose() { watcher?.close(); clearInterval(timer); } });
}

// ---- Teleport: type /adjutant-online into another session's terminal ------

const VOICE_DIR = path.dirname(hook.EVENTS_DIR);
const TERMINALS_FILE = path.join(VOICE_DIR, `terminals-${process.pid}.json`);
const TELEPORT_REQUEST = path.join(VOICE_DIR, 'teleport-request.json');
const TELEPORT_RESULT = path.join(VOICE_DIR, 'teleport-result.json');
const TELEPORT_MAX_AGE_MS = 10_000;
/** The only text this extension ever types into a terminal. */
const TELEPORT_COMMAND = '/adjutant-online';

const NBSP = '\u00a0';
/** A tab name as it is spoken and listed: no-break spaces read as spaces. */
const spaced = (name) => name.split(NBSP).join(' ');

/** Lists this window's terminals with their shell process ids, for voice-teleport.py. */
async function reportTerminals() {
  const list = [];
  for (const t of vscode.window.terminals) {
    let shellPid;
    try { shellPid = await t.processId; } catch { shellPid = undefined; }
    if (shellPid) list.push({ name: spaced(t.name), shellPid });
  }
  try {
    fs.mkdirSync(VOICE_DIR, { recursive: true });
    fs.writeFileSync(`${TERMINALS_FILE}.tmp`, JSON.stringify(list));
    fs.renameSync(`${TERMINALS_FILE}.tmp`, TERMINALS_FILE);
  } catch (e) { log.appendLine(`teleport: could not list terminals: ${e.message}`); }
}

function writeResult(result) {
  try {
    fs.writeFileSync(`${TELEPORT_RESULT}.tmp`, JSON.stringify({ ...result, time: Date.now() / 1000 }));
    fs.renameSync(`${TELEPORT_RESULT}.tmp`, TELEPORT_RESULT);
  } catch (e) { log.appendLine(`teleport: could not write the result: ${e.message}`); }
}

/** Answers a teleport request if the target terminal is in this window. Types only TELEPORT_COMMAND. */
async function handleTeleport() {
  let request;
  try {
    if (Date.now() - fs.statSync(TELEPORT_REQUEST).mtimeMs > TELEPORT_MAX_AGE_MS) return;
    request = JSON.parse(fs.readFileSync(TELEPORT_REQUEST, 'utf8'));
  } catch { return; } // no request, or not complete yet
  const shellPid = Number(request.shellPid);
  if (!shellPid) return;
  let target;
  for (const t of vscode.window.terminals) {
    try { if ((await t.processId) === shellPid) { target = t; break; } } catch { /* a closed terminal */ }
  }
  if (!target) return; // another window's terminal
  const mine = `${TELEPORT_REQUEST}.claimed-${process.pid}`;
  try { fs.renameSync(TELEPORT_REQUEST, mine); fs.unlinkSync(mine); } catch { return; } // already answered
  // The Enter goes separately: arriving with the text, Claude Code may take it as part of a paste.
  target.sendText(TELEPORT_COMMAND, false);
  await new Promise((r) => setTimeout(r, 300));
  target.sendText('\r', false);
  log.appendLine(`teleport: typed ${TELEPORT_COMMAND} into "${target.name}" (shell ${shellPid})`);
  writeResult({ status: 'sent', shellPid });
}

function watchTeleport(context) {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  void reportTerminals();
  let watcher;
  try {
    watcher = fs.watch(VOICE_DIR, (_, name) => { if (name === path.basename(TELEPORT_REQUEST)) void handleTeleport(); });
  } catch { /* the timer below still answers */ }
  const timer = setInterval(() => { void reportTerminals(); void handleTeleport(); }, 2000);
  context.subscriptions.push(
    vscode.window.onDidOpenTerminal(() => void reportTerminals()),
    vscode.window.onDidCloseTerminal(() => void reportTerminals()),
    { dispose() { watcher?.close(); clearInterval(timer); try { fs.unlinkSync(TERMINALS_FILE); } catch { /* gone */ } } },
  );
}

// ---- Open a session: start Claude Code in a new terminal tab (voice.sh open-session) ----

const WINDOW_FILE = path.join(VOICE_DIR, `window-${process.pid}.json`);
const OPEN_REQUEST = path.join(VOICE_DIR, 'open-request.json');
const OPEN_RESULT = path.join(VOICE_DIR, 'open-result.json');
/** A window that is not the most recently focused one for the folder waits this long before taking a request itself. */
const OPEN_DEFER_MS = 1500;
/** The modes `claude --permission-mode` accepts; anything else starts Claude Code with no flag. */
const PERMISSION_MODES = new Set(['acceptEdits', 'auto', 'bypassPermissions', 'manual', 'dontAsk', 'plan']);
let focusedAt = 0;

const realFolder = (p) => { try { return fs.realpathSync(p); } catch { return path.resolve(p); } };
const myFolders = () => (vscode.workspace.workspaceFolders || []).filter((f) => f.uri.scheme === 'file').map((f) => realFolder(f.uri.fsPath));

/** The workspace file this window was opened from (real path), or ''. */
const myWorkspaceFile = () => {
  const f = vscode.workspace.workspaceFile;
  return f && f.scheme === 'file' ? realFolder(f.fsPath) : '';
};

/** True if this window is the one a request's `window` names: its workspace file, or its single folder. */
function isWindow(target) {
  if (typeof target !== 'string' || !target) return false;
  const t = realFolder(target);
  const file = myWorkspaceFile();
  if (file) return file === t;
  const folders = myFolders();
  return folders.length === 1 && folders[0] === t;
}

/** Reports this window's folders, workspace file and when it last had focus, for voice-open-session.py and the other windows. */
function reportWindow() {
  try {
    fs.mkdirSync(VOICE_DIR, { recursive: true });
    fs.writeFileSync(`${WINDOW_FILE}.tmp`, JSON.stringify({ folders: myFolders(), workspaceFile: myWorkspaceFile(), focusedAt }));
    fs.renameSync(`${WINDOW_FILE}.tmp`, WINDOW_FILE);
  } catch (e) { log.appendLine(`open-session: could not report the window: ${e.message}`); }
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

/** True if another live window with this folder had focus more recently than this one. */
function anotherWindowIsFirst(repo) {
  let names = [];
  try { names = fs.readdirSync(VOICE_DIR); } catch { return false; }
  for (const name of names) {
    const m = /^window-(\d+)\.json$/.exec(name);
    if (!m || Number(m[1]) === process.pid || !alive(Number(m[1]))) continue;
    try {
      const w = JSON.parse(fs.readFileSync(path.join(VOICE_DIR, name), 'utf8'));
      if ((w.folders || []).map(realFolder).includes(repo) && Number(w.focusedAt || 0) > focusedAt) return true;
    } catch { /* being written */ }
  }
  return false;
}

function writeOpenResult(result) {
  try {
    fs.writeFileSync(`${OPEN_RESULT}.tmp`, JSON.stringify({ ...result, time: Date.now() / 1000 }));
    fs.renameSync(`${OPEN_RESULT}.tmp`, OPEN_RESULT);
  } catch (e) { log.appendLine(`open-session: could not write the result: ${e.message}`); }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The terminal of this window whose shell has that process id, or undefined. */
async function terminalByShell(shellPid) {
  for (const t of vscode.window.terminals) {
    try { if ((await t.processId) === shellPid) return t; } catch { /* a closed terminal */ }
  }
  return undefined;
}

/** The editor group and index of a terminal shown as an editor tab, found by its being the group's active tab. */
function editorTabOf(terminal) {
  for (const group of vscode.window.tabGroups.all) {
    const tab = group.activeTab;
    if (tab && tab.input instanceof vscode.TabInputTerminal && tab.label === terminal.name) return { group, index: group.tabs.indexOf(tab) };
  }
  return undefined;
}

/**
 * The terminal location for a request's placement: `after` (a shell pid) puts the tab in that terminal's editor
 * group, directly after it (a new editor opens right of its group's active one); `group` "right" or "left" puts it
 * in editor group two or one. Keyboard focus stays where it is. { location, placed } or {} for no placement.
 */
async function placementFor(request) {
  const afterShell = Number(request.afterShell) || 0;
  if (afterShell || request.after) {
    const anchor = afterShell ? await terminalByShell(afterShell) : undefined;
    if (anchor) {
      anchor.show(true); // the anchor becomes its group's active editor, without focus
      await new Promise((r) => setTimeout(r, 150));
      const at = editorTabOf(anchor);
      if (at) return { location: { viewColumn: at.group.viewColumn, preserveFocus: true }, placed: true, anchor: at };
    }
    return { location: { viewColumn: vscode.ViewColumn.One, preserveFocus: true }, placed: false };
  }
  if (request.group === 'right') return { location: { viewColumn: vscode.ViewColumn.Two, preserveFocus: true }, placed: true };
  if (request.group === 'left') return { location: { viewColumn: vscode.ViewColumn.One, preserveFocus: true }, placed: true };
  return {};
}

/**
 * Takes an open request if it names this window (`window`), or else if its repository is one of this window's
 * folders. Types only "claude", or "claude --resume <uuid>" for a moved session, with "--permission-mode <mode>" when
 * the mode is one Claude Code accepts; the folder and tab name are terminal options.
 */
async function handleOpen() {
  let request;
  let age;
  try {
    age = Date.now() - fs.statSync(OPEN_REQUEST).mtimeMs;
    request = JSON.parse(fs.readFileSync(OPEN_REQUEST, 'utf8'));
  } catch { return; } // no request, or not complete yet
  const validMs = Math.min(Number(request.validFor) || 10, 120) * 1000;
  if (age > validMs || typeof request.repo !== 'string' || !request.id) return;
  const repo = realFolder(request.repo);
  if (request.window) {
    if (!isWindow(request.window)) return; // only the named window takes it
  } else {
    if (!myFolders().includes(repo)) return;
    if (age < OPEN_DEFER_MS && anotherWindowIsFirst(repo)) return; // the more recently focused window answers first
  }
  const mine = `${OPEN_REQUEST}.claimed-${process.pid}`;
  try { fs.renameSync(OPEN_REQUEST, mine); fs.unlinkSync(mine); } catch { return; } // already taken
  // Words are joined by no-break spaces: when VS Code reattaches a terminal after a reload it takes the saved name
  // as a process title and cuts it at the first ordinary space ("tab triggers" became "tab"). Reported back with spaces.
  const name = typeof request.tab === 'string' && request.tab.trim() ? request.tab.trim().slice(0, 60).replace(/\s+/g, NBSP) : 'claude';
  if (request.resume !== undefined && !(typeof request.resume === 'string' && UUID.test(request.resume))) {
    log.appendLine('open-session: refused a resume request whose session id is not a UUID');
    writeOpenResult({ id: request.id, status: 'failed', reason: 'the session id is not a UUID' });
    return;
  }
  let command = request.resume ? `claude --resume ${request.resume}` : 'claude';
  if (PERMISSION_MODES.has(request.mode)) command += ` --permission-mode ${request.mode}`;
  try {
    const place = await placementFor(request);
    const terminal = vscode.window.createTerminal({ name, cwd: repo, ...(place.location ? { location: place.location } : {}) });
    if (!place.location) terminal.show();
    terminal.sendText(command, true);
    const shellPid = await terminal.processId;
    if (place.anchor) await new Promise((r) => setTimeout(r, 150));
    if (place.anchor) {
      const now = editorTabOf(terminal);
      if (!now || now.group !== place.anchor.group || now.index !== place.anchor.index + 1) {
        log.appendLine(`open-session: the new tab did not land directly after its anchor (${now ? now.index : '?'} vs ${place.anchor.index + 1})`);
      }
    }
    log.appendLine(`open-session: started "${command}" in a new tab "${name}" (shell ${shellPid}) in ${repo}`);
    writeOpenResult({ id: request.id, status: 'started', shellPid: shellPid || 0, placed: place.placed !== false });
  } catch (e) {
    log.appendLine(`open-session: could not start the terminal: ${e.message}`);
    writeOpenResult({ id: request.id, status: 'failed', reason: `could not start the terminal: ${e.message}` });
  }
}

function watchOpen(context) {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  if (vscode.window.state.focused) focusedAt = Date.now() / 1000;
  reportWindow();
  void handleOpen(); // a new window opened for a request finds it here
  let watcher;
  try {
    watcher = fs.watch(VOICE_DIR, (_, name) => { if (name === path.basename(OPEN_REQUEST)) void handleOpen(); });
  } catch { /* the timer below still answers */ }
  const timer = setInterval(() => void handleOpen(), 1000);
  context.subscriptions.push(
    vscode.window.onDidChangeWindowState((s) => { if (s.focused) { focusedAt = Date.now() / 1000; reportWindow(); } }),
    vscode.workspace.onDidChangeWorkspaceFolders(() => reportWindow()),
    { dispose() { watcher?.close(); clearInterval(timer); try { fs.unlinkSync(WINDOW_FILE); } catch { /* gone */ } } },
  );
}

// ---- Close or place a session's tab (voice.sh close-session, move-session) ----

const TAB_REQUEST = path.join(VOICE_DIR, 'tab-request.json');
const TAB_RESULT = path.join(VOICE_DIR, 'tab-result.json');
const TAB_MAX_AGE_MS = 10_000;

function writeTabResult(result) {
  try {
    fs.writeFileSync(`${TAB_RESULT}.tmp`, JSON.stringify({ ...result, time: Date.now() / 1000 }));
    fs.renameSync(`${TAB_RESULT}.tmp`, TAB_RESULT);
  } catch (e) { log.appendLine(`tabs: could not write the result: ${e.message}`); }
}

/**
 * Moves a terminal of this window to the request's placement: into the editor area if it is in the panel, then to
 * the right or left group, or directly after the anchor terminal. Focus is given back to the terminal that had it.
 */
async function placeTerminal(terminal, request) {
  const before = vscode.window.activeTerminal;
  terminal.show(false);
  await new Promise((r) => setTimeout(r, 150));
  if (!editorTabOf(terminal)) {
    await vscode.commands.executeCommand('workbench.action.terminal.moveToEditor');
    await new Promise((r) => setTimeout(r, 150));
  }
  let placed = true;
  const afterShell = Number(request.afterShell) || 0;
  if (afterShell || request.after) {
    const anchor = afterShell ? await terminalByShell(afterShell) : undefined;
    let at;
    if (anchor) { anchor.show(true); await new Promise((r) => setTimeout(r, 150)); at = editorTabOf(anchor); }
    terminal.show(false);
    await new Promise((r) => setTimeout(r, 150));
    if (at) {
      const groupIndex = vscode.window.tabGroups.all.indexOf(at.group);
      const here = editorTabOf(terminal);
      if (here && here.group !== at.group) await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'group', value: groupIndex + 1 });
      await new Promise((r) => setTimeout(r, 150));
      const anchorIndex = at.group.tabs.findIndex((t) => t.input instanceof vscode.TabInputTerminal && t.label === anchor.name);
      await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'tab', value: anchorIndex + 2 });
    } else {
      await vscode.commands.executeCommand('moveActiveEditor', { to: 'first', by: 'group' });
      placed = false;
    }
  } else if (request.group === 'right') {
    if (vscode.window.tabGroups.all.length < 2) await vscode.commands.executeCommand('workbench.action.moveEditorToRightGroup');
    else await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'group', value: 2 });
  } else if (request.group === 'left') {
    await vscode.commands.executeCommand('moveActiveEditor', { to: 'first', by: 'group' });
  }
  if (before && before !== terminal) before.show(false);
  return placed;
}

/** Answers a close or place request for a terminal of this window. Types nothing into any terminal. */
async function handleTab() {
  let request;
  try {
    if (Date.now() - fs.statSync(TAB_REQUEST).mtimeMs > TAB_MAX_AGE_MS) return;
    request = JSON.parse(fs.readFileSync(TAB_REQUEST, 'utf8'));
  } catch { return; } // no request, or not complete yet
  const shellPid = Number(request.shellPid);
  if (!shellPid || !request.id || !['close', 'place'].includes(request.action)) return;
  if (request.action === 'place' && !isWindow(request.window)) return;
  const target = await terminalByShell(shellPid);
  if (!target) return; // another window's terminal
  const mine = `${TAB_REQUEST}.claimed-${process.pid}`;
  try { fs.renameSync(TAB_REQUEST, mine); fs.unlinkSync(mine); } catch { return; } // already answered
  try {
    if (request.action === 'close') {
      target.dispose();
      log.appendLine(`tabs: closed "${target.name}" (shell ${shellPid})`);
      writeTabResult({ id: request.id, status: 'closed' });
    } else {
      const placed = await placeTerminal(target, request);
      log.appendLine(`tabs: placed "${target.name}" (shell ${shellPid})${placed ? '' : ', anchor not found'}`);
      writeTabResult({ id: request.id, status: 'placed', placed });
    }
  } catch (e) {
    log.appendLine(`tabs: ${request.action} failed: ${e.message}`);
    writeTabResult({ id: request.id, status: 'failed', reason: e.message });
  }
}

function watchTabs(context) {
  let watcher;
  try {
    watcher = fs.watch(VOICE_DIR, (_, name) => { if (name === path.basename(TAB_REQUEST)) void handleTab(); });
  } catch { /* the timer below still answers */ }
  const timer = setInterval(() => void handleTab(), 1000);
  context.subscriptions.push({ dispose() { watcher?.close(); clearInterval(timer); } });
}

// ---- The Explorer follows the active terminal's repository ----

const SESSIONS_DIR = path.join(process.env.CLAUDE_CONFIG_DIR || path.join(require('node:os').homedir(), '.claude'), 'sessions');

const parentPid = (pid) => {
  try { return Number(fs.readFileSync(`/proc/${pid}/stat`, 'utf8').split(')').pop().trim().split(/\s+/)[1]) || 0; } catch { return 0; }
};

/** The Claude Code session whose process is a child of that shell: { cwd, name }, or undefined. */
function sessionInShell(shellPid) {
  let names = [];
  try { names = fs.readdirSync(SESSIONS_DIR); } catch { return undefined; }
  for (const n of names) {
    if (!n.endsWith('.json')) continue;
    try {
      const s = JSON.parse(fs.readFileSync(path.join(SESSIONS_DIR, n), 'utf8'));
      if (s.pid && alive(s.pid) && parentPid(s.pid) === shellPid) return { cwd: s.cwd || '', name: s.name || '' };
    } catch { /* being written */ }
  }
  return undefined;
}

/** The workspace folder that holds the active terminal's working folder, and the session in it. */
async function activeRepository() {
  const t = vscode.window.activeTerminal;
  if (!t) return undefined;
  let shellPid;
  try { shellPid = await t.processId; } catch { shellPid = 0; }
  const session = shellPid ? sessionInShell(shellPid) : undefined;
  let cwd = session?.cwd || t.shellIntegration?.cwd?.fsPath || '';
  if (!cwd) { const c = t.creationOptions?.cwd; cwd = typeof c === 'string' ? c : c?.fsPath || ''; }
  if (!cwd) return undefined;
  cwd = realFolder(cwd);
  const folder = (vscode.workspace.workspaceFolders || [])
    .filter((f) => f.uri.scheme === 'file')
    .map((f) => ({ f, real: realFolder(f.uri.fsPath) }))
    .filter(({ real }) => cwd === real || cwd.startsWith(real + path.sep))
    .sort((a, b) => b.real.length - a.real.length)[0]?.f;
  return folder ? { folder, terminal: t, session } : undefined;
}

/** The "Session Tab" view in the Explorer: the active tab's repository and session. Its visibility tells the extension whether the Explorer is showing. */
class SessionTabView {
  constructor() { this.emitter = new vscode.EventEmitter(); this.onDidChangeTreeData = this.emitter.event; this.item = undefined; }
  set(repo) {
    this.item = repo ? { label: repo.folder.name, description: repo.session?.name || spaced(repo.terminal.name) } : undefined;
    this.emitter.fire();
  }
  getTreeItem(e) { const i = new vscode.TreeItem(e.label); i.description = e.description; i.iconPath = new vscode.ThemeIcon('terminal'); return i; }
  getChildren(e) { return e || !this.item ? [] : [this.item]; }
}

function watchExplorer(context) {
  // A collapsed Session Tab view turns the follow off without a sign; say so once, the first time it does.
  const hintOnce = () => {
    if (context.globalState.get('explorerFollowHinted') || !config().get('explorerFollow') || (vscode.workspace.workspaceFolders || []).length < 2) return;
    void context.globalState.update('explorerFollowHinted', true);
    void vscode.window.showInformationMessage(
      'Adjutant Voice: the Explorer follows the active terminal only while its "Session Tab" view is expanded and showing. Expand that view in the Explorer to turn the follow on.');
  };
  const provider = new SessionTabView();
  const view = vscode.window.createTreeView('adjutantVoice.sessionTab', { treeDataProvider: provider });
  let timer;
  let busy = false;
  const follow = (restoreFocus) => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const repo = await activeRepository();
      provider.set(repo);
      if (busy || !repo || !config().get('explorerFollow') || (vscode.workspace.workspaceFolders || []).length < 2) return;
      if (!view.visible) { hintOnce(); return; } // the Explorer is hidden, shows another view, or the view is collapsed: open nothing
      busy = true;
      try {
        // Collapse every root (the Explorer's own "Collapse Folders": no focus, no editor closed), then reveal and
        // expand the active one. revealInExplorer focuses the Explorer; the terminal gets the focus back at once.
        await vscode.commands.executeCommand('workbench.files.action.collapseExplorerFolders');
        await vscode.commands.executeCommand('revealInExplorer', repo.folder.uri);
        await vscode.commands.executeCommand('list.expand');
        if (restoreFocus) repo.terminal.show(false);
      } catch (e) {
        log.appendLine(`explorer: could not reveal ${repo.folder.name}: ${e.message}`);
      } finally { busy = false; }
    }, 300);
  };
  context.subscriptions.push(
    view,
    vscode.window.onDidChangeActiveTerminal(() => follow(true)),
    // Shown again by the owner: the Explorer has the focus already, so it keeps it.
    view.onDidChangeVisibility((e) => { if (e.visible) follow(false); }),
    { dispose() { clearTimeout(timer); } },
  );
  void activeRepository().then((r) => provider.set(r)); // no reveal at start: it would take the focus
}

async function offerHook(context) {
  if (!config().get('claude') || hook.installed() || context.globalState.get('hookOffered')) return;
  await context.globalState.update('hookOffered', true);
  const pick = await vscode.window.showInformationMessage(
    'Adjutant Voice can announce when Claude Code finishes a turn. This adds a Stop hook to your Claude Code settings.', 'Install Hook', 'Not Now');
  if (pick === 'Install Hook') await vscode.commands.executeCommand('adjutantVoice.installClaudeHook');
}

function activate(context) {
  log = vscode.window.createOutputChannel('Adjutant Voice');
  context.subscriptions.push(
    log,
    vscode.commands.registerCommand('adjutantVoice.test', () => { warned = false; say('Voice check. All systems are nominal.', true); }),
    vscode.commands.registerCommand('adjutantVoice.installClaudeHook', () => {
      try {
        const added = hook.install();
        void vscode.window.showInformationMessage(added ? `Hook added to ${hook.SETTINGS}. It applies to Claude Code sessions started from now on.` : 'The Claude Code hook is already installed.');
      } catch (e) { void vscode.window.showErrorMessage(`Could not edit ${hook.SETTINGS}: ${e.message}`); }
    }),
    vscode.commands.registerCommand('adjutantVoice.removeClaudeHook', () => {
      try {
        void vscode.window.showInformationMessage(hook.remove() ? `Hook removed from ${hook.SETTINGS}.` : 'The Claude Code hook was not installed.');
      } catch (e) { void vscode.window.showErrorMessage(`Could not edit ${hook.SETTINGS}: ${e.message}`); }
    }),
  );
  watchTasks(context);
  watchTerminal(context);
  watchClaude(context);
  watchTeleport(context);
  watchOpen(context);
  watchTabs(context);
  watchExplorer(context);
  void offerHook(context);
}

module.exports = { activate, deactivate() {} };
