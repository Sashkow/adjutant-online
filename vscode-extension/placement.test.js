import { describe, expect, it } from 'vitest';
import placement from './placement.js';

const { createPlacer } = placement;

/**
 * A small VS Code: editor groups of terminal tabs, where `show` takes effect only after `lag` ms (as in VS Code,
 * where the focus change arrives later) and the move commands act on whatever is the active editor at that moment.
 */
function fakeVscode({ lag = 40, stubborn = false, deaf = false } = {}) {
  class TabInputTerminal {}
  const groups = [];
  const state = { activeGroup: undefined, activeTerminal: undefined };
  const tab = (t) => ({ input: new TabInputTerminal(), label: t.name, terminal: t });
  const newGroup = () => { const g = { tabs: [], activeTab: undefined }; groups.push(g); return g; };
  const renumber = () => {
    for (let i = groups.length - 1; i >= 0; i--) if (!groups[i].tabs.length && groups.length > 1) groups.splice(i, 1);
    groups.forEach((g, i) => { g.viewColumn = i + 1; });
  };
  const where = (t) => { for (const g of groups) { const x = g.tabs.find((y) => y.terminal === t); if (x) return { g, x }; } return undefined; };
  const panel = new Set();
  const terminal = (name) => {
    const t = {
      name,
      show(preserveFocus) {
        if (deaf) return;
        setTimeout(() => {
          const w = where(t);
          if (w) { w.g.activeTab = w.x; if (!preserveFocus) { state.activeGroup = w.g; state.activeTerminal = t; } }
          else if (panel.has(t) && !preserveFocus) state.activeTerminal = t;
        }, lag);
      },
    };
    return t;
  };
  const moveTo = (dest, index) => {
    const src = state.activeGroup;
    const x = src?.activeTab;
    if (!x || stubborn) return;
    const from = src.tabs.indexOf(x);
    src.tabs.splice(from, 1);
    src.activeTab = src.tabs[Math.min(from, src.tabs.length - 1)];
    const at = index ?? (dest.activeTab ? dest.tabs.indexOf(dest.activeTab) + 1 : dest.tabs.length);
    dest.tabs.splice(Math.min(at, dest.tabs.length), 0, x);
    dest.activeTab = x;
    state.activeGroup = dest;
    renumber();
  };
  const commands = {
    'workbench.action.terminal.moveToEditor': () => {
      const t = state.activeTerminal;
      if (!t || !panel.has(t) || stubborn) return;
      panel.delete(t);
      const g = state.activeGroup;
      const x = tab(t);
      g.tabs.splice(g.activeTab ? g.tabs.indexOf(g.activeTab) + 1 : g.tabs.length, 0, x);
      g.activeTab = x;
    },
    'workbench.action.moveEditorToRightGroup': () => moveTo(newGroup()),
    moveActiveEditor: ({ to, by, value }) => {
      if (by === 'group') {
        const n = to === 'first' ? 1 : value;
        moveTo(groups[n - 1] || newGroup());
      } else if (by === 'tab') {
        moveTo(state.activeGroup, value - 1);
      }
    },
  };
  const vscode = {
    TabInputTerminal,
    window: {
      tabGroups: { get all() { return groups; }, get activeTabGroup() { return state.activeGroup; } },
      get activeTerminal() { return state.activeTerminal; },
    },
    commands: { executeCommand: async (id, arg) => { commands[id](arg); } },
  };
  return {
    vscode,
    /** Opens terminals as tabs of group `column` (1-based), the last one active and focused. */
    open(column, ...names) {
      while (groups.length < column) newGroup();
      const g = groups[column - 1];
      const out = names.map((n) => { const t = terminal(n); const x = tab(t); g.tabs.push(x); g.activeTab = x; return t; });
      state.activeGroup = g;
      state.activeTerminal = out[out.length - 1];
      renumber();
      return out;
    },
    inPanel(name) { const t = terminal(name); panel.add(t); return t; },
    layout: () => groups.map((g) => g.tabs.map((x) => x.label)),
    state,
  };
}

const placerFor = (fake) => createPlacer(fake.vscode, { waitMs: 400, stepMs: 5 });

describe('placing a tab', () => {
  it('puts six tabs in the right group back to back, though focus arrives late', async () => {
    const fake = fakeVscode({ lag: 40 });
    const names = ['review answers', 'one', 'two', 'three', 'four', 'five'];
    const tabs = fake.open(1, ...names, 'supervisor');
    const placer = placerFor(fake);
    for (const t of tabs.slice(0, 6)) expect(await placer.place(t, { group: 'right' })).toEqual({ placed: true, reason: '' });
    expect(fake.layout()).toEqual([['supervisor'], names]);
    expect(fake.state.activeTerminal.name).toBe('supervisor'); // focus went back
  });

  it('moves tabs back to the left group', async () => {
    const fake = fakeVscode();
    fake.open(1, 'supervisor');
    const [a, b] = fake.open(2, 'a', 'b');
    const placer = placerFor(fake);
    expect((await placer.place(a, { group: 'left' })).placed).toBe(true);
    expect((await placer.place(b, { group: 'left' })).placed).toBe(true);
    expect(fake.layout()).toEqual([['supervisor', 'a', 'b']]);
  });

  it('puts a tab directly after its anchor, in the anchor group, from another group or from before it', async () => {
    const fake = fakeVscode();
    const [x, y] = fake.open(1, 'x', 'y');
    const [anchor] = fake.open(2, 'anchor', 'z');
    const placer = placerFor(fake);
    expect((await placer.place(x, { afterShell: 7 }, anchor)).placed).toBe(true);
    expect(fake.layout()).toEqual([['y'], ['anchor', 'x', 'z']]);
    const [first] = fake.open(2, 'first');
    fake.vscode.window.tabGroups.all[1].tabs.unshift(fake.vscode.window.tabGroups.all[1].tabs.pop()); // first, then anchor
    expect(fake.layout()[1]).toEqual(['first', 'anchor', 'x', 'z']);
    expect((await placer.place(first, { afterShell: 7 }, anchor)).placed).toBe(true);
    expect(fake.layout()[1]).toEqual(['anchor', 'first', 'x', 'z']);
    expect(y.name).toBe('y');
  });

  it('brings a terminal from the panel into the editor area first', async () => {
    const fake = fakeVscode();
    fake.open(1, 'supervisor');
    const t = fake.inPanel('from panel');
    expect((await placerFor(fake).place(t, { group: 'right' })).placed).toBe(true);
    expect(fake.layout()).toEqual([['supervisor'], ['from panel']]);
  });

  it('reports unplaced, with the reason, when the anchor is gone: the tab goes left', async () => {
    const fake = fakeVscode();
    fake.open(1, 'supervisor');
    const [t] = fake.open(2, 't');
    expect(await placerFor(fake).place(t, { afterShell: 9 }, undefined)).toEqual({ placed: false, reason: 'the anchor terminal was not found' });
    expect(fake.layout()).toEqual([['supervisor', 't']]);
  });

  it('reports unplaced when the move does nothing, instead of trusting the command', async () => {
    const fake = fakeVscode({ stubborn: true });
    const [t] = fake.open(1, 't', 'supervisor');
    const result = await placerFor(fake).place(t, { group: 'right' });
    expect(result.placed).toBe(false);
    expect(result.reason).toMatch(/right group/);
  });

  it('reports unplaced, and moves nothing, when the terminal never becomes the active editor', async () => {
    const fake = fakeVscode({ deaf: true });
    const [t] = fake.open(1, 't', 'supervisor');
    expect(await placerFor(fake).place(t, { group: 'right' })).toEqual({ placed: false, reason: 'the tab did not become the active editor' });
    expect(fake.layout()).toEqual([['t', 'supervisor']]); // the supervisor, the active editor, was not moved instead
  });
});
