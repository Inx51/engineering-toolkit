// SPEC 2.6: at a workspace root every file is judged under its own repo's settings and TDD state.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const hasGitleaks = spawnSync('gitleaks', ['version']).status === 0;
const needsGitleaks = { skip: !hasGitleaks && 'gitleaks is not installed' };
// Built at runtime so the scanner never finds a token in this file.
const githubToken = ['ghp', '8x9QZb3LkT2mNv7Rw4Yc1Hd6Fj0Ps5Ue2Ka9'].join('_');

const settings = {
  tdd_gate: {
    enabled: true,
    refactor_marker: 'tdd:refactor',
    test_commands: { node: ['npm test'] },
    production_globs: { node: ['src/**/*.mjs'] },
    never_blocked_globs: { node: ['tests/**'] },
  },
  acceptance_lock: { enabled: true, globs: { node: ['tests/acceptance/**'] } },
  mutation_gate: { enabled: true, threshold: 80, commands: { node: 'npx stryker run' }, exclude_globs: {} },
  secret_scan: { enabled: true, tool: 'gitleaks', fail_closed: true },
};

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' });

/** A root (no repo, no settings) holding repos `a` and `b`, each with its own settings cache. */
const workspace = async () => {
  const root = await mkdtemp(join(tmpdir(), 'toolkit-gates-'));
  for (const name of ['a', 'b']) {
    const repo = join(root, name);
    await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
    git(repo, 'init', '--quiet');
    await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(settings));
  }
  return root;
};

const run = (script, args, event) =>
  spawnSync('node', [join(hooks, script), ...args], { input: JSON.stringify({ session_id: 's1', ...event }), encoding: 'utf8' });

const decisionOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput?.permissionDecision : undefined;
};

// PostToolUse reports the shell's cwd after the command, so `cd a && npm test` arrives with cwd = a.
const testRun = (cwd, stdout) =>
  run('tdd-gate.mjs', ['record'], {
    hook_event_name: 'PostToolUse',
    cwd,
    tool_name: 'Bash',
    tool_input: { command: 'cd a && npm test' },
    tool_response: { stdout, stderr: '' },
  });

const RED = 'ℹ fail 1';
const GREEN = 'ℹ fail 0';

const write = (cwd, file_path, script = 'tdd-gate.mjs', args = ['guard']) =>
  decisionOf(run(script, args, { hook_event_name: 'PreToolUse', cwd, tool_name: 'Write', tool_input: { file_path } }));

test('Given_a_root_session_with_repo_a_red_When_production_code_is_written_Then_a_is_open_and_b_is_denied', async () => {
  const root = await workspace();
  testRun(join(root, 'a'), RED);

  assert.equal(write(root, join(root, 'a/src/x.mjs')), undefined);
  assert.equal(write(root, join(root, 'b/src/x.mjs')), 'deny');
});

test('Given_a_session_in_a_subfolder_of_a_repo_When_tests_turn_red_Then_its_production_code_may_change', async () => {
  const root = await workspace();
  const sub = join(root, 'a/src');
  await mkdir(sub, { recursive: true });

  assert.equal(write(sub, join(sub, 'x.mjs')), 'deny');
  testRun(sub, RED);
  assert.equal(write(sub, join(sub, 'x.mjs')), undefined);
});

test('Given_a_root_session_with_repo_a_red_When_an_acceptance_test_in_a_is_edited_Then_the_user_is_asked', async () => {
  const root = await workspace();
  testRun(join(root, 'a'), RED);

  const decision = write(root, join(root, 'a/tests/acceptance/x.test.mjs'), 'acceptance-lock.mjs', []);

  assert.equal(decision, 'ask');
});

const stage = async (repo, file, content) => {
  await mkdir(dirname(join(repo, file)), { recursive: true });
  await writeFile(join(repo, file), content);
  git(repo, 'add', file);
};

const bash = (script, cwd, command) =>
  run(script, [], { hook_event_name: 'PreToolUse', cwd, tool_name: 'Bash', tool_input: { command } });

test('Given_a_root_session_and_repo_a_green_without_a_mutation_run_When_committing_in_a_Then_the_commit_is_denied', async () => {
  const root = await workspace();
  testRun(join(root, 'a'), GREEN);
  await stage(join(root, 'a'), 'src/x.mjs', 'export const x = 1;\n');

  assert.equal(decisionOf(bash('mutation-gate.mjs', root, 'cd a && git commit -m "x"')), 'deny');
});

test('Given_a_root_session_and_a_secret_staged_in_repo_a_When_committing_in_a_Then_the_commit_is_denied', needsGitleaks, async () => {
  const root = await workspace();
  await stage(join(root, 'a'), 'config.json', `{ "token": "${githubToken}" }\n`);

  assert.equal(decisionOf(bash('secret-scan.mjs', root, 'cd a && git commit -m "x"')), 'deny');
});
