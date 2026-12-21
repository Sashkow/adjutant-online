'use strict';
/**
 * Puts a terminal tab into an editor group, or directly after another terminal's tab, and checks that it got there.
 * VS Code's move commands act on the active editor, so every move waits until the terminal really is the active
 * editor first, and every move is followed by a check of where the tab is: placing reports false instead of
 * trusting the commands. The vscode API is passed in, so tests can drive this with a fake.
 */

const WAIT_MS = 1500; // the longest a single step waits for VS Code to catch up
const STEP_MS = 30;

function createPlacer(vscode, { waitMs = WAIT_MS, stepMs = STEP_MS, sleep } = {}) {
  const pause = sleep || ((ms) => new Promise((r) => setTimeout(r, ms)));
  const groups = () => vscode.window.tabGroups.all;
  const isTabOf = (tab, terminal) => !!tab && tab.input instanceof vscode.TabInputTerminal && tab.label === terminal.name;

  /** Waits until `check()` is true, or the time is up: the last answer. */
  async function until(check, ms = waitMs) {
    const end = Date.now() + ms;
    for (;;) {
      if (check()) return true;
      if (Date.now() >= end) return false;
      await pause(stepMs);
    }
  }

  /**
   * The editor tab of a terminal: { group, column, index }, or undefined while it is in the panel. Tabs are known
   * only by label, so when several terminals share a name the active one of them is taken, else the first.
   */
  function locate(terminal) {
    const found = [];
    for (const group of groups()) {
      group.tabs.forEach((tab, index) => {
        if (isTabOf(tab, terminal)) found.push({ group, column: group.viewColumn, index, active: group.activeTab === tab });
      });
    }
    if (found.length > 1 && vscode.window.activeTerminal === terminal) {
      const g = vscode.window.tabGroups.activeTabGroup;
      const mine = found.find((f) => f.group === g && f.active);
      if (mine) return mine;
    }
    return found.find((f) => f.active) || found[0];
  }

  /** The terminal is the active editor of the active group, so moveActiveEditor acts on it. */
  function isActiveEditor(terminal) {
    const g = vscode.window.tabGroups.activeTabGroup;
    return !!g && isTabOf(g.activeTab, terminal) && vscode.window.activeTerminal === terminal;
  }

  /** Makes the terminal the active editor, bringing it from the panel into the editor area if needed. */
  async function activate(terminal) {
    terminal.show(false);
    if (await until(() => isActiveEditor(terminal))) return true;
    if (!locate(terminal) && vscode.window.activeTerminal === terminal) {
      await vscode.commands.executeCommand('workbench.action.terminal.moveToEditor');
      terminal.show(false);
      return until(() => isActiveEditor(terminal));
    }
    return false;
  }

  /** Moves the (active) terminal to the editor group in `column`, creating a right group if there is only one. */
  async function toColumn(terminal, column) {
    const here = locate(terminal);
    if (here && here.column === column) return true;
    if (column === 2 && groups().length < 2) await vscode.commands.executeCommand('workbench.action.moveEditorToRightGroup');
    else if (column === 1) await vscode.commands.executeCommand('moveActiveEditor', { to: 'first', by: 'group' });
    else await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'group', value: column });
    return until(() => locate(terminal)?.column === column);
  }

  /** Moves the (active) terminal directly after the anchor, in the anchor's group. */
  async function afterAnchor(terminal, anchor) {
    const at = locate(anchor);
    if (!at) return 'the anchor tab was not found';
    if (!(await toColumn(terminal, at.column))) return "the tab did not reach the anchor's group";
    if (!(await until(() => isActiveEditor(terminal)))) {
      if (!(await activate(terminal))) return 'the tab did not become the active editor after the group move';
    }
    const next = () => {
      const a = locate(anchor);
      const t = locate(terminal);
      return a && t && a.column === t.column && t.index === a.index + 1;
    };
    if (next()) return '';
    const a = locate(anchor);
    const t = locate(terminal);
    if (!a || !t || a.column !== t.column) return "the tab left the anchor's group";
    const index = t.index < a.index ? a.index : a.index + 1; // where it must end, the anchor shifting left if it was before
    await vscode.commands.executeCommand('moveActiveEditor', { to: 'position', by: 'tab', value: index + 1 });
    return (await until(next)) ? '' : 'the tab did not land directly after its anchor';
  }

  /**
   * Places the terminal per the request: after `anchor` (a terminal, or undefined when the request names one that
   * was not found), or in group "right" (column 2) or "left" (column 1). Without an anchor an `after` request puts
   * the tab in the left group and is not placed. Focus is given back to the terminal that had it.
   * Answers { placed, reason }, `reason` saying what went wrong when not placed.
   */
  async function place(terminal, request, anchor) {
    const before = vscode.window.activeTerminal;
    let reason = '';
    if (!(await activate(terminal))) reason = 'the tab did not become the active editor';
    else if (request.afterShell || request.after) {
      if (anchor) reason = await afterAnchor(terminal, anchor);
      else {
        await toColumn(terminal, 1);
        reason = 'the anchor terminal was not found';
      }
    } else if (request.group === 'right' || request.group === 'left') {
      const column = request.group === 'right' ? 2 : 1;
      if (!(await toColumn(terminal, column))) reason = `the tab did not reach the ${request.group} group`;
    }
    if (before && before !== terminal) {
      before.show(false);
      await until(() => vscode.window.activeTerminal === before); // the next request starts from a settled window
    }
    if (!reason) { // a last look, after focus went back: it must still be where it was put
      if (request.afterShell || request.after) {
        const a = locate(anchor);
        const t = locate(terminal);
        if (!(a && t && a.column === t.column && t.index === a.index + 1)) reason = 'the tab moved away from its anchor';
      } else if (request.group === 'right' || request.group === 'left') {
        if (locate(terminal)?.column !== (request.group === 'right' ? 2 : 1)) reason = `the tab is not in the ${request.group} group`;
      }
    }
    return { placed: !reason, reason };
  }

  return { place, locate, isActiveEditor, activate, until };
}

module.exports = { createPlacer, WAIT_MS };
