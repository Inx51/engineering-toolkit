// TDD gate rules (SPEC 6.3): which writes count as production code, and the session's red/green state.
import { readFile } from 'node:fs/promises';
import { join, matchesGlob, relative } from 'node:path';

const settingsOf = async (cwd) =>
  JSON.parse(await readFile(join(cwd, '.toolkit/cache/settings.json'), 'utf8')).tdd_gate;

const globsOf = (byStack = {}) => Object.values(byStack).flat();

const isProduction = (settings, cwd, path) => {
  const file = relative(cwd, path);
  return (
    globsOf(settings.production_globs).some((glob) => matchesGlob(file, glob)) &&
    !globsOf(settings.never_blocked_globs).some((glob) => matchesGlob(file, glob))
  );
};

const deny = (files, phase) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason:
    `TDD gate (red-green-refactor is a Rule): the last test run in this session is '${phase}', so production ` +
    `code may not change (${files.join(', ')}). Write a failing test for the next behaviour, run it and show it red; ` +
    'then write only the code it demands. After green, run `echo tdd:refactor` before refactoring.',
});

export const guard = async ({ cwd, tool_input }) => {
  const settings = await settingsOf(cwd);
  const files = [tool_input.file_path].filter((path) => isProduction(settings, cwd, path));
  if (files.length > 0) return deny(files.map((path) => relative(cwd, path)), 'none');
};
