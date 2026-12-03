// Acceptance-test lock (SPEC 6.4, TST-02): while the TDD gate is red, acceptance tests change only with the user's approval.
import { readFile } from 'node:fs/promises';
import { join, matchesGlob, relative } from 'node:path';
import { phaseOf } from './tdd-gate.mjs';

const settingsOf = async (cwd) =>
  JSON.parse(await readFile(join(cwd, '.toolkit/cache/settings.json'), 'utf8')).acceptance_lock;

const ask = (file) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'ask',
  permissionDecisionReason:
    `Acceptance-test lock (TST-02): the last test run is red and ${file} is an acceptance test. ` +
    'An acceptance test changes only when the requirement changes, never to make code pass; approve only if the requirement changed.',
});

export const lock = async ({ cwd, session_id, tool_input }) => {
  const settings = await settingsOf(cwd);
  const file = relative(cwd, tool_input.file_path);
  const isAcceptanceTest = Object.values(settings.globs).flat().some((glob) => matchesGlob(file, glob));
  if (isAcceptanceTest && (await phaseOf(cwd, session_id)) === 'red') return ask(file);
};
