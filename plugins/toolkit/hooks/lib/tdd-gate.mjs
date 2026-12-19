// TDD gate rules (SPEC 6.3): which writes count as production code, and the session's red/green state.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, matchesGlob, relative, resolve } from 'node:path';
import { hookSettings } from './hook-settings.mjs';
import { settingsRootOf } from './settings-root.mjs';

const settingsOf = (cwd) => hookSettings(cwd, 'tdd_gate');

const RED = /(failed:[ \t]*[1-9]|Failed!|\b[1-9]\d*[ \t]+failed\b(?!:)|error CS\d+|error TS\d+|\bFAIL\b|Build FAILED|^(?:ℹ|#) fail [1-9])/m;
const GREEN = /(failed:[ \t]*0\b|Passed!|\b\d+[ \t]+passed\b|^(?:ℹ|#) fail 0\b)/m;

const statePath = (cwd, session) => join(cwd, '.toolkit/cache/tdd', `${session ?? 'unknown'}.json`);

const stateOf = async (cwd, session) => {
  try {
    return JSON.parse(await readFile(statePath(cwd, session), 'utf8'));
  } catch {
    return { phase: 'none' };
  }
};

const writeState = async (cwd, session, state) => {
  await mkdir(join(cwd, '.toolkit/cache/tdd'), { recursive: true });
  await writeFile(statePath(cwd, session), JSON.stringify(state));
};

export const phaseOf = async (cwd, session) => (await stateOf(cwd, session)).phase;

export const mutationOf = async (cwd, session) => (await stateOf(cwd, session)).mutation;

// Stryker.NET "The final mutation score is 85.71 %"; StrykerJS "Final mutation score (of) 85.71 …" (only with
// thresholds.break) or its table row "All files | 85.71 |"; Gremlins "Test efficacy: 85.71%".
const MUTATION_SCORE = /(?:final mutation score (?:is |of )?|^All files\s*\|\s*|Test efficacy:\s*)([\d.]+)/im;

const recordMutation = async (cwd, session, command, output) => {
  const commands = Object.values((await hookSettings(cwd, 'mutation_gate')).commands ?? {});
  const isMutationRun = commands.some((configured) => command.includes(configured.split(' --')[0]));
  const score = output.match(MUTATION_SCORE)?.[1];
  if (!isMutationRun || score === undefined) return false;
  await writeState(cwd, session, { ...(await stateOf(cwd, session)), mutation: { score: Number(score) } });
  return true;
};

const savePhase = async (cwd, session, phase) => {
  // A mutation run counts until the next red starts a new cycle (TST-11: red → green → mutate → refactor → commit).
  const { mutation } = phase === 'red' ? {} : await stateOf(cwd, session);
  await writeState(cwd, session, { phase, at: new Date().toISOString(), mutation });
};

const globsOf = (byStack = {}) => Object.values(byStack).flat();

const isProduction = (settings, cwd, path) => {
  const file = relative(cwd, path);
  return (
    globsOf(settings.production_globs).some((glob) => matchesGlob(file, glob)) &&
    !globsOf(settings.never_blocked_globs).some((glob) => matchesGlob(file, glob))
  );
};

const deny = (files, phase, marker) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason:
    `TDD gate (red-green-refactor is a Rule): the last test run in this session is '${phase}', so production ` +
    `code may not change (${files.join(', ')}). Write a failing test for the next behaviour, run it and show it red; ` +
    `then write only the code it demands. After green, run \`echo ${marker}\` before refactoring.`,
});

// Test runners colour their summaries when they see CI or a TTY; the codes would split "1 failed".
const ANSI_CODES = /\x1B\[[0-9;]*[A-Za-z]/g;

const outputOf = (response) =>
  (typeof response === 'object' && response !== null
    ? ['stdout', 'stderr', 'output'].map((key) => response[key] ?? '').join('\n')
    : String(response ?? '')
  ).replace(ANSI_CODES, '');

const isRefactorMarker = (command, marker) => {
  const [echo, word, ...rest] = command.trim().split(/\s+/);
  return echo === 'echo' && rest.length === 0 && [marker, `'${marker}'`, `"${marker}"`].includes(word);
};

// PostToolUse reports the shell's cwd after the command, so the run belongs to the repo holding cwd.
export const record = async (event) => {
  const repo = settingsRootOf(event.cwd);
  if (repo !== undefined) return recordIn({ ...event, cwd: repo });
};

const recordIn = async ({ cwd, session_id, tool_input, tool_response }) => {
  const settings = await settingsOf(cwd);
  if (settings.enabled === false) return;
  if (isRefactorMarker(tool_input.command, settings.refactor_marker)) {
    if ((await phaseOf(cwd, session_id)) !== 'green') {
      return note('TDD gate: a refactor can only start after a green run; write or fix the failing test first.');
    }
    await savePhase(cwd, session_id, 'refactor');
    return note('TDD gate: refactor open. Change structure only; run the tests next and keep them green.');
  }
  const output = outputOf(tool_response);
  if (await recordMutation(cwd, session_id, tool_input.command, output)) return;
  const isTestRun = globsOf(settings.test_commands).some((command) => tool_input.command.includes(command));
  if (!isTestRun) return;
  const phase = RED.test(output) ? 'red' : GREEN.test(output) ? 'green' : undefined;
  if (!phase) return;
  await savePhase(cwd, session_id, phase);
  return note(RECORDED[phase](settings.refactor_marker));
};

const RECORDED = {
  red: () => 'TDD gate: red recorded. Write only the production code this failing test demands.',
  green: (marker) =>
    `TDD gate: green recorded. Next: refactor (\`echo ${marker}\` first) or write the next failing test.`,
};

const note = (additionalContext) => ({ hookEventName: 'PostToolUse', additionalContext });

// Bash: only real write targets count, not paths merely mentioned in text.
const TARGETS = [
  />>?\s*([^\s;|&<>]+)/g,
  /\btee\s+(?:-a\s+)?([^\s;|&]+)/g,
  /\bsed\s+-i\S*\s+(?:'[^']*'|"[^"]*"|\S+)\s+([^\s;|&]+)/g,
  /\b(?:cp|mv|install)\s+(?:-\S+\s+)*\S+\s+([^\s;|&]+)/g,
];

// Heredoc bodies and quoted text are data, not shell syntax: `echo "a > $b"` writes nothing. Masking keeps every
// index aligned with the command, so a quoted target (`> "$OUT"`) is still read from the original text.
const HEREDOC = /(<<-?\s*(['"]?)(\w+)\2[^\n]*\n)([\s\S]*?)(\n\s*\3(?=\n|$))/g;
const QUOTED = /'[^']*'|"(?:\\.|[^"\\])*"/g;
const mask = (text) => text.replace(/[^\n]/g, '_');

const shellSyntaxOf = (command) =>
  command
    .replace(HEREDOC, (_, open, _quote, _tag, body, close) => open + mask(body) + close)
    .replace(QUOTED, (quoted) => quoted[0] + mask(quoted.slice(1, -1)) + quoted.at(-1));

const targetsOf = (command, pattern) =>
  [...shellSyntaxOf(command).matchAll(pattern)].map((match) => {
    const start = match.index + match[0].length - match[1].length;
    return command.slice(start, start + match[1].length).replace(/^['"]|['"]$/g, '');
  });

// git commands only write through git itself; their messages may mention anything.
const bashTargets = (command) =>
  /^\s*git\b/.test(command) ? [] : TARGETS.flatMap((pattern) => targetsOf(command, pattern));

const writtenPaths = (tool_name, tool_input) =>
  tool_name === 'Bash'
    ? bashTargets(tool_input.command)
    : [tool_input.file_path ?? tool_input.notebook_path].filter(Boolean);

// A path hidden in a shell variable can't be checked: it counts as production code of the cwd's repo.
const repoOfWrite = (path, cwd) => settingsRootOf(path.includes('$') ? cwd : path);

const blockedWrite = async (path, cwd, session) => {
  const repo = repoOfWrite(path, cwd);
  const settings = repo === undefined ? { enabled: false } : await settingsOf(repo);
  if (settings.enabled === false || !(path.includes('$') || isProduction(settings, repo, path))) return undefined;
  const phase = await phaseOf(repo, session);
  return phase === 'red' || phase === 'refactor' ? undefined : { file: relative(cwd, path), phase, settings };
};

export const guard = async ({ cwd, session_id, tool_name, tool_input }) => {
  const blocked = [];
  for (const path of writtenPaths(tool_name, tool_input)) blocked.push(await blockedWrite(resolve(cwd, path), cwd, session_id));
  const denied = blocked.filter(Boolean);
  if (denied.length === 0) return;
  return deny(denied.map((write) => write.file), denied[0].phase, denied[0].settings.refactor_marker);
};
