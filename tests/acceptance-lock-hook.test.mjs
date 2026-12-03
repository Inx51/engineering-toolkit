import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const settings = {
  tdd_gate: {
    enabled: true,
    refactor_marker: 'tdd:refactor',
    test_commands: { dotnet: ['dotnet test'] },
    production_globs: { dotnet: ['**/*.cs'] },
    never_blocked_globs: { dotnet: ['**/*.Tests/**'] },
  },
  acceptance_lock: { enabled: true, globs: { dotnet: ['**/Acceptance/**'] } },
};

const red = 'Failed!  - Failed:     1, Passed:     4, Skipped:     0, Total:     5';

const repoWith = async (repoSettings = settings) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-lock-'));
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(repoSettings));
  return repo;
};

const pipe = (script, args, event) =>
  spawnSync('node', [join(hooks, script), ...args], {
    input: JSON.stringify({ session_id: 's1', ...event }),
    encoding: 'utf8',
  });

const recordRun = (repo, stdout) =>
  pipe('tdd-gate.mjs', ['record'], {
    cwd: repo,
    tool_name: 'Bash',
    tool_input: { command: 'dotnet test' },
    tool_response: { stdout },
  });

const lock = (repo, file) =>
  pipe('acceptance-lock.mjs', [], { cwd: repo, tool_name: 'Edit', tool_input: { file_path: join(repo, file) } });

const decisionOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
};

const acceptanceTest = 'src/Orders.Tests/Acceptance/PlaceOrderTests.cs';

test('Given_a_red_run_When_an_acceptance_test_is_edited_Then_the_user_is_asked', async () => {
  const repo = await repoWith();
  recordRun(repo, red);

  const output = decisionOf(lock(repo, acceptanceTest));

  assert.equal(output?.hookEventName, 'PreToolUse');
  assert.equal(output.permissionDecision, 'ask');
  assert.match(output.permissionDecisionReason, /PlaceOrderTests\.cs/);
});

const quietCases = {
  without_a_settings_cache: async () => mkdtemp(join(tmpdir(), 'toolkit-lock-')),
  switched_off: async () => {
    const repo = await repoWith({ ...settings, acceptance_lock: { ...settings.acceptance_lock, enabled: false } });
    recordRun(repo, red);
    return repo;
  },
};

test('Given_a_broken_settings_cache_When_the_lock_runs_Then_the_call_passes_with_a_warning', async () => {
  const repo = await repoWith();
  await writeFile(join(repo, '.toolkit/cache/settings.json'), '{ "acceptance_lock": ');

  const result = lock(repo, acceptanceTest);

  assert.equal(result.status, 0, result.stderr);
  assert.match(JSON.parse(result.stdout).systemMessage, /^Acceptance-test lock could not run: /);
});

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_the_lock_runs_before_file_writes', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  assert.deepEqual(
    registered.PreToolUse.find((registration) => registration.matcher === 'Write|Edit|MultiEdit'),
    {
      matcher: 'Write|Edit|MultiEdit',
      hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/acceptance-lock.mjs"' }],
    },
  );
});

for (const [situation, makeRepo] of Object.entries(quietCases)) {
  test(`Given_a_repo_${situation}_When_an_acceptance_test_is_edited_Then_the_lock_stays_silent`, async () => {
    const repo = await makeRepo();

    const result = lock(repo, acceptanceTest);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
  });
}
