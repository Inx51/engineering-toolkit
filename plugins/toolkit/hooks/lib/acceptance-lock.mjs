// Acceptance-test lock (SPEC 6.4, TST-02): while the TDD gate is red, acceptance tests change only with the user's approval.
import { matchesGlob, relative, resolve } from 'node:path';
import { hookSettings } from './hook-settings.mjs';
import { settingsRootOf } from './settings-root.mjs';
import { phaseOf } from './tdd-gate.mjs';

const ask = (file) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'ask',
  permissionDecisionReason:
    `Acceptance-test lock (TST-02): the last test run is red and ${file} is an acceptance test. ` +
    'An acceptance test changes only when the requirement changes, never to make code pass; approve only if the requirement changed.',
});

export const lock = async ({ cwd, session_id, tool_input }) => {
  const path = resolve(cwd, tool_input.file_path);
  const repo = settingsRootOf(path);
  if (repo === undefined) return;
  const settings = await hookSettings(repo, 'acceptance_lock');
  if (settings.enabled === false) return;
  const file = relative(repo, path);
  const isAcceptanceTest = Object.values(settings.globs).flat().some((glob) => matchesGlob(file, glob));
  if (isAcceptanceTest && (await phaseOf(repo, session_id)) === 'red') return ask(file);
};
