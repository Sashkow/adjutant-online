import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import machine from './machine.js';

const { cpuPressure, memoryAvailable, batteryLevel, heatMargin, criticalMargin, tick, loadState, saveState, holdsLock } = machine;

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'machine-'));
const put = (root, rel, text) => { const f = path.join(root, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, text); };

describe('readings', () => {
  it('reads processor pressure, and falls back to the load average', () => {
    const proc = tmp();
    put(proc, 'pressure/cpu', 'some avg10=1.00 avg60=42.50 avg300=3.00 total=1\n');
    expect(cpuPressure(proc)).toBe(42.5);
    const bare = tmp();
    put(bare, 'loadavg', `${os.cpus().length * 2} 1 1 1/1 1\n`);
    expect(cpuPressure(bare)).toBeCloseTo(50);
    expect(cpuPressure(tmp())).toBeUndefined();
  });
  it('reads available memory as a share of the total', () => {
    const proc = tmp();
    put(proc, 'meminfo', 'MemTotal:       16000000 kB\nMemFree: 1 kB\nMemAvailable:   1280000 kB\n');
    expect(memoryAvailable(proc)).toBeCloseTo(8);
    expect(memoryAvailable(tmp())).toBeUndefined();
  });
  it('reads the battery, which counts as full when it is not discharging', () => {
    const sys = tmp();
    put(sys, 'class/power_supply/BAT1/capacity', '4\n');
    put(sys, 'class/power_supply/BAT1/status', 'Discharging\n');
    expect(batteryLevel(sys)).toBe(4);
    put(sys, 'class/power_supply/BAT1/status', 'Charging\n');
    expect(batteryLevel(sys)).toBe(100);
    expect(batteryLevel(tmp())).toBeUndefined(); // no battery at all
    const ac = tmp();
    put(ac, 'class/power_supply/AC/online', '1\n');
    expect(batteryLevel(ac)).toBeUndefined();
  });
  it('reads the package temperature against its recommended maximum', () => {
    const sys = tmp();
    put(sys, 'class/hwmon/hwmon3/name', 'coretemp\n');
    put(sys, 'class/hwmon/hwmon3/temp1_label', 'Package id 0\n');
    put(sys, 'class/hwmon/hwmon3/temp1_input', '95000\n');
    put(sys, 'class/hwmon/hwmon3/temp1_max', '100000\n');
    put(sys, 'class/hwmon/hwmon3/temp2_input', '99000\n');
    put(sys, 'class/hwmon/hwmon3/temp2_max', '100000\n');
    expect(heatMargin(sys)).toBe(5);
    expect(heatMargin(tmp())).toBeUndefined();
  });
  it('reads the critical trip points, skipping a nonsense one', () => {
    const sys = tmp();
    put(sys, 'class/thermal/thermal_zone0/temp', '100000\n');
    put(sys, 'class/thermal/thermal_zone0/trip_point_0_type', 'passive\n');
    put(sys, 'class/thermal/thermal_zone0/trip_point_0_temp', '90000\n');
    put(sys, 'class/thermal/thermal_zone0/trip_point_1_type', 'critical\n');
    put(sys, 'class/thermal/thermal_zone0/trip_point_1_temp', '110000\n');
    put(sys, 'class/thermal/thermal_zone1/temp', '30000\n'); // a wireless card with a negative limit
    put(sys, 'class/thermal/thermal_zone1/trip_point_0_type', 'critical\n');
    put(sys, 'class/thermal/thermal_zone1/trip_point_0_temp', '-274000\n');
    expect(criticalMargin(sys)).toBe(10);
    expect(criticalMargin(tmp())).toBeUndefined();
  });
});

/** Steps the clock by hand: feed one reading every `every` seconds for `seconds`. Returns the lines spoken and the final state. */
function run(readingAt, seconds, { state = {}, start = 0, every = 10, settings } = {}) {
  const spoken = [];
  let s = state;
  for (let t = 0; t <= seconds; t += every) {
    const r = tick(s, readingAt(t), start + t * 1000, settings);
    s = r.state;
    spoken.push(...r.speak.map((c) => ({ line: c.line, at: t, urgent: c.urgent })));
  }
  return { spoken, state: s };
}
const lines = (r) => r.spoken.map((x) => x.line);

describe('episodes', () => {
  it('speaks the processors after a minute of pressure', () => {
    expect(lines(run(() => ({ cpu: 60 }), 120))).toEqual(['Not enough minerals.']);
    expect(run(() => ({ cpu: 60 }), 120).spoken[0].at).toBe(60);
  });
  it('ignores a short burst', () => {
    expect(lines(run((t) => ({ cpu: t < 20 ? 90 : 5 }), 300))).toEqual([]);
  });
  it('speaks memory after 30 seconds below 8 %', () => {
    const r = run(() => ({ memory: 7 }), 600);
    expect(lines(r)).toEqual(['Insufficient Vespene gas.']);
    expect(r.spoken[0].at).toBe(30);
  });
  it('speaks the battery on one reading, and not while it charges', () => {
    const low = run(() => ({ battery: 5 }), 0);
    expect(lines(low)).toEqual(['Not enough energy.']);
    expect(low.spoken[0].urgent).toBe(true);
    expect(lines(run(() => ({ battery: 100 }), 100))).toEqual([]); // 4 % and charging reads as 100
  });
  it('says nothing about a reading the system does not offer', () => {
    expect(lines(run(() => ({}), 600))).toEqual([]);
  });
  it('does not speak one hot reading', () => {
    expect(lines(run((t) => ({ critical: t === 30 ? 2 : 20 }), 300))).toEqual([]);
  });
  it('gives a hot build the lower line only', () => {
    // 95 °C of a 100 °C maximum is a margin of 5; the critical point is 110 °C, a margin of 15.
    const r = run(() => ({ heat: 5, critical: 15 }), 300);
    expect(lines(r)).toEqual(['Heat exceeding recommended level.']);
  });
  it('gives the processor at its maximum the lower line only', () => {
    expect(lines(run(() => ({ heat: 0, critical: 10 }), 300))).toEqual(['Heat exceeding recommended level.']);
  });
  it('speaks critical heat 10 seconds near the shutdown point, and keeps the lower line silent', () => {
    const r = run(() => ({ heat: -6, critical: 4 }), 300);
    expect(lines(r)).toEqual(['Heat level critical: shutdown imminent.']);
    expect(r.spoken[0].at).toBe(10);
  });
  it('speaks critical after the lower warning, without repeating the lower one', () => {
    const r = run((t) => (t < 100 ? { heat: 5, critical: 15 } : { heat: -6, critical: 4 }), 400);
    expect(lines(r)).toEqual(['Heat exceeding recommended level.', 'Heat level critical: shutdown imminent.']);
  });
  it('speaks once while a condition stays', () => {
    expect(lines(run(() => ({ memory: 5 }), 20 * 60))).toEqual(['Insufficient Vespene gas.']);
  });
  it('speaks once for a temperature that hovers at the threshold', () => {
    // 89 to 91 °C of 100: margins 11 and 9, around the begin figure of 10.
    const r = run((t) => ({ heat: t % 20 === 0 ? 9 : 11, critical: 20 }), 600);
    expect(lines(r)).toEqual(['Heat exceeding recommended level.']);
  });
  it('is silent when a cleared condition returns within 30 minutes, and speaks after', () => {
    // Overloaded 0-100 s (spoken at 60), clear from 100 s to 500 s, overloaded again at 700 s (10 minutes after), then again at 2500 s (40 minutes).
    const at = (t) => ({ cpu: t < 100 ? 80 : t < 700 ? 5 : t < 1000 ? 80 : t < 2200 ? 5 : 80 });
    const r = run(at, 3000);
    expect(r.spoken.map((x) => x.at)).toEqual([60, 2260]);
  });
  it('keeps the episode when a window is reloaded', () => {
    const first = run(() => ({ memory: 5 }), 60);
    expect(lines(first)).toEqual(['Insufficient Vespene gas.']);
    const file = path.join(tmp(), 'state.json');
    saveState(file, first.state);
    const second = run(() => ({ memory: 5 }), 120, { state: loadState(file), start: 70_000 });
    expect(lines(second)).toEqual([]);
  });
  it('can be switched to other figures', () => {
    expect(lines(run(() => ({ cpu: 30 }), 120, { settings: { cpuBegin: 25 } }))).toEqual(['Not enough minerals.']);
  });
});

describe('the watching window', () => {
  it('lets one process watch and another take over when it is gone', () => {
    const file = path.join(tmp(), 'lock.json');
    expect(holdsLock(file, 100, 1000, () => true)).toBe(true);
    expect(holdsLock(file, 200, 2000, () => true)).toBe(false); // the holder is alive and fresh
    expect(holdsLock(file, 100, 3000, () => true)).toBe(true); // the holder refreshes
    expect(holdsLock(file, 200, 4000, () => false)).toBe(true); // the holder is gone
    expect(holdsLock(file, 100, 5000, () => true)).toBe(false);
    expect(holdsLock(file, 100, 70_000, () => true)).toBe(true); // 200's heartbeat is a minute old
  });
});
