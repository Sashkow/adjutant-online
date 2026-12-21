'use strict';
/**
 * Watches the state of the computer (Linux): processor pressure, available memory, battery, and two levels of
 * heat. Each reading is a number, or undefined when the system does not offer it (then its line is never
 * raised). The episode logic is a pure function of readings and time. No VS Code dependency.
 */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return undefined; } };
const num = (text) => { const n = Number(String(text === undefined ? '' : text).trim()); return Number.isFinite(n) && String(text).trim() !== '' ? n : undefined; };
const SANE_TRIP = (c) => c >= 60 && c <= 150; // a critical trip point outside this is nonsense (a wireless card reports a negative one)

// ---- Readings ----------------------------------------------------------------

/** Share (0-100) of the last minute in which some work waited for a processor; the load average stands in where the pressure file is missing. */
function cpuPressure(proc = '/proc') {
  const pressure = read(path.join(proc, 'pressure/cpu'));
  const m = pressure && /^some .*?avg60=([\d.]+)/m.exec(pressure);
  if (m) return Number(m[1]);
  const load = num((read(path.join(proc, 'loadavg')) || '').split(/\s+/)[0]);
  const cpus = (os.cpus() || []).length;
  // A load of twice the number of processors counts as 50, the pressure figure's default threshold.
  return load !== undefined && cpus ? Math.min(100, (load / cpus) * 25) : undefined;
}

/** Available memory as a share (0-100) of the total. */
function memoryAvailable(proc = '/proc') {
  const text = read(path.join(proc, 'meminfo'));
  if (!text) return undefined;
  const total = /^MemTotal:\s+(\d+)/m.exec(text);
  const free = /^MemAvailable:\s+(\d+)/m.exec(text);
  return total && free && Number(total[1]) > 0 ? (Number(free[1]) / Number(total[1])) * 100 : undefined;
}

/** The battery's level, or 100 while it is not discharging (charging, full): the lowest of the batteries. Undefined without a battery. */
function batteryLevel(sys = '/sys') {
  const base = path.join(sys, 'class/power_supply');
  let names = [];
  try { names = fs.readdirSync(base).filter((n) => /^BAT/.test(n)); } catch { return undefined; }
  const levels = names.map((n) => {
    const capacity = num(read(path.join(base, n, 'capacity')));
    const status = (read(path.join(base, n, 'status')) || '').trim();
    return capacity === undefined ? undefined : status === 'Discharging' ? capacity : 100;
  }).filter((v) => v !== undefined);
  return levels.length ? Math.min(...levels) : undefined;
}

/** How many degrees the processor package is below its recommended maximum (coretemp), or undefined. */
function heatMargin(sys = '/sys') {
  const base = path.join(sys, 'class/hwmon');
  let dirs = [];
  try { dirs = fs.readdirSync(base); } catch { return undefined; }
  for (const d of dirs) {
    if ((read(path.join(base, d, 'name')) || '').trim() !== 'coretemp') continue;
    let files = [];
    try { files = fs.readdirSync(path.join(base, d)); } catch { continue; }
    const inputs = files.map((f) => /^temp(\d+)_input$/.exec(f)).filter(Boolean).map((m) => m[1]);
    const readings = inputs.map((i) => ({
      temp: num(read(path.join(base, d, `temp${i}_input`))),
      max: num(read(path.join(base, d, `temp${i}_max`))),
      label: (read(path.join(base, d, `temp${i}_label`)) || '').trim(),
    })).filter((r) => r.temp !== undefined && r.max !== undefined && SANE_TRIP(r.max / 1000));
    if (!readings.length) continue;
    const pick = readings.find((r) => /package/i.test(r.label)) || readings.sort((a, b) => b.temp - a.temp)[0];
    return (pick.max - pick.temp) / 1000;
  }
  return undefined;
}

/** The smallest margin, in degrees, between any thermal zone and its critical trip point; undefined if no zone has a sane one. */
function criticalMargin(sys = '/sys') {
  const base = path.join(sys, 'class/thermal');
  let zones = [];
  try { zones = fs.readdirSync(base).filter((n) => /^thermal_zone\d+$/.test(n)); } catch { return undefined; }
  const margins = [];
  for (const z of zones) {
    const temp = num(read(path.join(base, z, 'temp')));
    if (temp === undefined) continue;
    let files = [];
    try { files = fs.readdirSync(path.join(base, z)); } catch { continue; }
    for (const f of files) {
      const m = /^trip_point_(\d+)_type$/.exec(f);
      if (!m || (read(path.join(base, z, f)) || '').trim() !== 'critical') continue;
      const trip = num(read(path.join(base, z, `trip_point_${m[1]}_temp`)));
      if (trip !== undefined && SANE_TRIP(trip / 1000)) margins.push((trip - temp) / 1000);
    }
  }
  return margins.length ? Math.min(...margins) : undefined;
}

function readAll(proc = '/proc', sys = '/sys') {
  return { cpu: cpuPressure(proc), memory: memoryAvailable(proc), battery: batteryLevel(sys), heat: heatMargin(sys), critical: criticalMargin(sys) };
}

// ---- Conditions ----------------------------------------------------------------

const DEFAULTS = { cpuBegin: 50, cpuClear: 20, memoryBegin: 8, memoryClear: 15, batteryBegin: 5, batteryClear: 10, heatMargin: 10, heatClearMargin: 20, criticalMargin: 5, criticalClearMargin: 15 };

/**
 * The five conditions. `holdS` is how long the begin figure must hold; `clearS` how long the clear figure
 * must hold; `gapS` the least time between two spoken times of the line.
 */
function conditions(s = {}) {
  const c = { ...DEFAULTS, ...s };
  return [
    { id: 'critical', reading: 'critical', line: 'Heat level critical: shutdown imminent.', urgent: true, front: true, holdS: 10, clearS: 120, gapS: 300, begins: (v) => v <= c.criticalMargin, clears: (v) => v >= c.criticalClearMargin },
    { id: 'battery', reading: 'battery', line: 'Not enough energy.', urgent: true, holdS: 0, clearS: 0, gapS: 0, begins: (v) => v <= c.batteryBegin, clears: (v) => v >= c.batteryClear },
    { id: 'cpu', reading: 'cpu', line: 'Not enough minerals.', urgent: false, holdS: 60, clearS: 120, gapS: 1800, begins: (v) => v >= c.cpuBegin, clears: (v) => v < c.cpuClear },
    { id: 'memory', reading: 'memory', line: 'Insufficient Vespene gas.', urgent: false, holdS: 30, clearS: 120, gapS: 1800, begins: (v) => v < c.memoryBegin, clears: (v) => v > c.memoryClear },
    { id: 'heat', reading: 'heat', line: 'Heat exceeding recommended level.', urgent: false, holdS: 60, clearS: 120, gapS: 1800, begins: (v) => v <= c.heatMargin, clears: (v) => v >= c.heatClearMargin, quietDuring: 'critical' },
  ];
}

/**
 * One step of one condition. `episode` is { active, since, clearSince, lastSpoken } (times in ms); `value` the
 * reading or undefined; `silenced` true while a worse line has said it. Returns { episode, speak, event }.
 */
function step(episode, value, now, cond, silenced = false) {
  const e = { active: false, since: undefined, clearSince: undefined, lastSpoken: undefined, ...episode };
  let speak = false;
  let event = '';
  if (value === undefined) { // the system does not say: nothing begins, and nothing clears
    if (!e.active) e.since = undefined;
    return { episode: e, speak, event };
  }
  if (!e.active) {
    if (cond.begins(value)) {
      if (e.since === undefined) e.since = now;
      if (now - e.since >= cond.holdS * 1000) {
        e.active = true;
        e.clearSince = undefined;
        const tooSoon = e.lastSpoken !== undefined && now - e.lastSpoken < cond.gapS * 1000;
        event = tooSoon || silenced ? 'began (silent)' : 'began';
        if (!tooSoon && !silenced) { speak = true; e.lastSpoken = now; }
      }
    } else if (cond.clears(value)) e.since = undefined; // between the two figures the hold goes on: a hovering reading is not a break
  } else if (cond.clears(value)) {
    if (e.clearSince === undefined) e.clearSince = now;
    if (now - e.clearSince >= cond.clearS * 1000) { e.active = false; e.since = undefined; e.clearSince = undefined; event = 'ended'; }
  } else e.clearSince = undefined;
  return { episode: e, speak, event };
}

/**
 * All conditions at one moment. `state` maps id to episode. Returns { state, speak: [condition], events: [text] },
 * the ones to speak with the critical line first. The lower heat line is silent while critical heat lasts.
 */
function tick(state, readings, now, settings = {}) {
  const next = {};
  const speak = [];
  const events = [];
  for (const cond of conditions(settings)) {
    const silenced = cond.quietDuring ? !!(next[cond.quietDuring] && next[cond.quietDuring].active) : false;
    const r = step(state[cond.id], readings[cond.reading], now, cond, silenced);
    next[cond.id] = r.episode;
    if (r.speak) speak.push(cond);
    if (r.event) events.push(`${cond.id} ${r.event}: ${readings[cond.reading] === undefined ? '?' : Math.round(readings[cond.reading] * 10) / 10}`);
  }
  return { state: next, speak, events };
}

// ---- Files: the episodes, and the lock that makes one window the watcher ---------

function loadState(file) {
  try { const s = JSON.parse(fs.readFileSync(file, 'utf8')); return s && typeof s === 'object' ? s : {}; } catch { return {}; }
}
function saveState(file, state) {
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(`${file}.tmp`, JSON.stringify(state)); fs.renameSync(`${file}.tmp`, file); } catch { /* the state is a convenience */ }
}

const STALE_MS = 60_000;
const alivePid = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return !!e && e.code === 'EPERM'; } };

/**
 * True if this process holds (or has just taken) the watcher lock. The holder refreshes its heartbeat; another
 * process takes over once the holder is gone or has not refreshed for a minute.
 */
function holdsLock(file, pid = process.pid, now = Date.now(), alive = alivePid) {
  let held;
  try { held = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { held = undefined; }
  if (held && held.pid !== pid && alive(held.pid) && now - held.time < STALE_MS) return false;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(`${file}.${pid}.tmp`, JSON.stringify({ pid, time: now }));
    fs.renameSync(`${file}.${pid}.tmp`, file);
    return true;
  } catch { return false; }
}

module.exports = { DEFAULTS, STALE_MS, cpuPressure, memoryAvailable, batteryLevel, heatMargin, criticalMargin, readAll, conditions, step, tick, loadState, saveState, holdsLock };
