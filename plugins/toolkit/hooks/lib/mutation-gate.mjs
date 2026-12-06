// Mutation gate (SPEC 6.5, TST-11): after green, production code is committed only after a mutation run.
import { execFileSync } from 'node:child_process';
import { matchesGlob } from 'node:path';
import { hookSettings } from './hook-settings.mjs';
import { mutationOf, phaseOf } from './tdd-gate.mjs';

const stagedFiles = (cwd) =>
  execFileSync('git', ['diff', '--cached', '--name-only'], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean);

const deny = (files, commands) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason:
    `Mutation gate (TST-11): tests are green but no mutation run is recorded for ${files.join(', ')}. ` +
    `Run ${commands.map((command) => `\`${command}\``).join(', ')} first.`,
});

const isCommit = (command) => /\bgit\s+commit\b/.test(command);

export const gate = async ({ cwd, session_id, tool_input }) => {
  if (!isCommit(tool_input.command)) return;
  const tdd = await hookSettings(cwd, 'tdd_gate');
  const settings = await hookSettings(cwd, 'mutation_gate');
  const files = stagedFiles(cwd).filter((file) =>
    Object.values(tdd.production_globs).flat().some((glob) => matchesGlob(file, glob)),
  );
  const mutation = await mutationOf(cwd, session_id);
  if (mutation?.score >= settings.threshold) return;
  if ((await phaseOf(cwd, session_id)) === 'green') return deny(files, Object.values(settings.commands));
};
