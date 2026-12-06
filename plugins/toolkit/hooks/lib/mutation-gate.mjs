// Mutation gate (SPEC 6.5, TST-11): after green, production code is committed only after a mutation run.
import { execFileSync } from 'node:child_process';
import { matchesGlob } from 'node:path';
import { hookSettings } from './hook-settings.mjs';
import { commandDirOf, settingsRootOf } from './settings-root.mjs';
import { mutationOf, phaseOf } from './tdd-gate.mjs';

const stagedFiles = (cwd) =>
  execFileSync('git', ['diff', '--cached', '--name-only'], { cwd, encoding: 'utf8' }).split('\n').filter(Boolean);

const deny = (reason) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason: `Mutation gate (TST-11): ${reason}`,
});

const noRun = (files, commands) =>
  deny(
    `tests are green but no mutation run is recorded for ${files.join(', ')}. ` +
      `Run ${commands.map((command) => `\`${command}\``).join(', ')} first.`,
  );

const belowThreshold = (score, threshold) =>
  deny(
    `the last mutation score ${score} % is below the threshold of ${threshold} %. ` +
      'Kill each surviving mutant with a new failing test, or list it with a reason (equivalent mutant), then run it again.',
  );

const isCommit = (command) => /\bgit\s+commit\b/.test(command);

export const gate = async ({ cwd, session_id, tool_input }) => {
  if (!isCommit(tool_input.command)) return;
  const repo = settingsRootOf(commandDirOf(cwd, tool_input.command));
  if (repo !== undefined) return gateIn(repo, session_id);
};

const gateIn = async (cwd, session_id) => {
  const tdd = await hookSettings(cwd, 'tdd_gate');
  const settings = await hookSettings(cwd, 'mutation_gate');
  if (settings.enabled === false) return;
  const matchesAny = (file, byStack = {}) => Object.values(byStack).flat().some((glob) => matchesGlob(file, glob));
  const files = stagedFiles(cwd).filter(
    (file) =>
      matchesAny(file, tdd.production_globs) &&
      !matchesAny(file, tdd.never_blocked_globs) &&
      !matchesAny(file, settings.exclude_globs),
  );
  if (files.length === 0) return;
  const stacks = Object.entries(tdd.production_globs)
    .filter(([, globs]) => files.some((file) => globs.some((glob) => matchesGlob(file, glob))))
    .map(([stack]) => stack);
  const skipped = stacks.filter((stack) => !settings.commands?.[stack]);
  if (skipped.length === stacks.length) {
    return {
      systemMessage: skipped
        .map((stack) => `Mutation gate: mutation testing skipped for ${stack} (no mutation_gate.commands.${stack}).`)
        .join(' '),
    };
  }
  const mutation = await mutationOf(cwd, session_id);
  if (mutation?.score >= settings.threshold) return;
  if (mutation) return belowThreshold(mutation.score, settings.threshold);
  if ((await phaseOf(cwd, session_id)) === 'green') return noRun(files, Object.values(settings.commands));
};
