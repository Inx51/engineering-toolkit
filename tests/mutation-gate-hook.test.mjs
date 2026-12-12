import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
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
  mutation_gate: {
    enabled: true,
    threshold: 80,
    scope: 'unit',
    commands: { dotnet: 'dotnet stryker --since --break-at 80' },
    exclude_globs: { dotnet: ['**/Program.cs'] },
  },
};

const green = 'Passed!  - Failed:     0, Passed:     5, Skipped:     0, Total:     5';

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' });

const repoWith = async (repoSettings = settings) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-mutation-'));
  git(repo, 'init', '-q');
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(repoSettings));
  return repo;
};

const stage = async (repo, file, content = 'class C {}') => {
  await mkdir(join(repo, file, '..'), { recursive: true });
  await writeFile(join(repo, file), content);
  git(repo, 'add', file);
};

const pipe = (script, args, event) =>
  spawnSync('node', [join(hooks, script), ...args], {
    input: JSON.stringify({ session_id: 's1', ...event }),
    encoding: 'utf8',
  });

const recordRun = (repo, command, stdout) =>
  pipe('tdd-gate.mjs', ['record'], { cwd: repo, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout } });

const commit = (repo, command = 'git commit -m "Orders: place an order"') =>
  pipe('mutation-gate.mjs', [], { cwd: repo, tool_name: 'Bash', tool_input: { command } });

const outputOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : undefined;
};

test('Given_a_green_run_and_no_mutation_run_When_production_code_is_committed_Then_the_commit_is_denied_naming_the_command', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);

  const output = outputOf(commit(repo))?.hookSpecificOutput;

  assert.equal(output?.hookEventName, 'PreToolUse');
  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /dotnet stryker --since --break-at 80/);
  assert.match(output.permissionDecisionReason, /src\/Orders\/PlaceOrder\.cs/);
});

test('Given_a_green_run_and_no_mutation_run_When_another_command_runs_Then_the_gate_stays_silent', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);

  assert.equal(outputOf(commit(repo, 'git status')), undefined);
});

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_the_mutation_gate_runs_before_Bash', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  assert.deepEqual(
    registered.PreToolUse.find((registration) => registration.matcher === 'Bash')?.hooks[0],
    { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/mutation-gate.mjs"' },
  );
});

const quietCases = {
  without_a_settings_cache: { mutation_gate: undefined, tdd_gate: undefined },
  with_the_gate_switched_off: { ...settings, mutation_gate: { ...settings.mutation_gate, enabled: false } },
};

for (const [situation, repoSettings] of Object.entries(quietCases)) {
  test(`Given_a_repo_${situation}_When_production_code_is_committed_after_green_Then_the_gate_stays_silent`, async () => {
    const repo = await repoWith(repoSettings);
    await stage(repo, 'src/Orders/PlaceOrder.cs');
    recordRun(repo, 'dotnet test', green);

    const result = commit(repo);

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
  });
}

const notMutated = {
  non_code: 'README.md',
  test_code: 'src/Orders.Tests/PlaceOrderTests.cs',
  excluded_code: 'src/Host/Program.cs',
};

for (const [kind, file] of Object.entries(notMutated)) {
  test(`Given_a_green_run_and_only_${kind}_staged_When_committed_Then_the_commit_passes`, async () => {
    const repo = await repoWith();
    await stage(repo, file);
    recordRun(repo, 'dotnet test', green);

    assert.equal(outputOf(commit(repo)), undefined);
  });
}

test('Given_a_stack_without_a_mutation_command_When_its_code_is_committed_after_green_Then_the_commit_passes_and_the_user_is_told', async () => {
  const repo = await repoWith({
    ...settings,
    tdd_gate: { ...settings.tdd_gate, production_globs: { ...settings.tdd_gate.production_globs, go: ['**/*.go'] } },
  });
  await stage(repo, 'cmd/server/main.go', 'package main');
  recordRun(repo, 'dotnet test', green);

  const output = outputOf(commit(repo));

  assert.equal(output?.hookSpecificOutput, undefined);
  assert.match(output.systemMessage, /mutation testing skipped for go \(no mutation_gate\.commands\.go\)/i);
});

const strykerNet = (score) => `[12:00:01 INF] The final mutation score is ${score} %`;

test('Given_a_mutation_run_at_the_threshold_after_green_When_production_code_is_committed_Then_the_commit_passes', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);
  recordRun(repo, 'dotnet stryker --since --break-at 80', strykerNet('80.00'));

  assert.equal(outputOf(commit(repo)), undefined);
});

test('Given_a_mutation_run_before_any_test_run_in_the_repo_When_it_is_recorded_Then_its_score_is_kept', async () => {
  const repo = await repoWith();

  const result = recordRun(repo, 'dotnet stryker --since --break-at 80', strykerNet('85.00'));

  assert.equal(outputOf(result), undefined);
  const state = JSON.parse(await readFile(join(repo, '.toolkit/cache/tdd/s1.json'), 'utf8'));
  assert.equal(state.mutation.score, 85);
});

test('Given_a_passing_mutation_run_and_a_refactor_ending_green_When_production_code_is_committed_Then_the_commit_passes', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);
  recordRun(repo, 'dotnet stryker --since --break-at 80', strykerNet('85.00'));
  recordRun(repo, 'echo tdd:refactor', '');
  recordRun(repo, 'dotnet test', green);

  assert.equal(outputOf(commit(repo)), undefined);
});

test('Given_a_passing_mutation_run_and_then_a_new_red_and_green_When_production_code_is_committed_Then_the_commit_is_denied', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);
  recordRun(repo, 'dotnet stryker --since --break-at 80', strykerNet('85.00'));
  recordRun(repo, 'dotnet test', 'Failed!  - Failed:     1, Passed:     5, Skipped:     0, Total:     6');
  recordRun(repo, 'dotnet test', green);

  assert.equal(outputOf(commit(repo))?.hookSpecificOutput.permissionDecision, 'deny');
});

const otherTools = {
  strykerjs_break_line: {
    stack: 'frontend',
    file: 'src/lib/cart.ts',
    command: 'npx stryker run --incremental',
    output: (score) => `INFO MutationTestReportHelper Final mutation score of ${score} is greater than or equal to break threshold 80`,
  },
  strykerjs_table: {
    stack: 'frontend',
    file: 'src/lib/cart.ts',
    command: 'npx stryker run --incremental',
    output: (score) => `File      | total  | covered | # killed\nAll files | ${score} |  ${score} |       12`,
  },
  gremlins: {
    stack: 'go',
    file: 'internal/orders/place.go',
    command: 'gremlins unleash --diff HEAD --fail-on timed-out,errored --threshold-efficacy 80',
    output: (score) => `Killed: 12, Lived: 3, Not covered: 0\nTest efficacy: ${score}%\nMutator coverage: 100.00%`,
  },
};

for (const [tool, { stack, file, command, output }] of Object.entries(otherTools)) {
  test(`Given_a_${tool}_run_at_the_threshold_When_its_code_is_committed_Then_the_commit_passes`, async () => {
    const repo = await repoWith({
      ...settings,
      tdd_gate: { ...settings.tdd_gate, production_globs: { [stack]: [`**/*${file.slice(file.lastIndexOf('.'))}`] } },
      mutation_gate: { ...settings.mutation_gate, commands: { [stack]: command } },
    });
    await stage(repo, file);
    recordRun(repo, 'dotnet test', green);
    recordRun(repo, command, output('80.00'));

    assert.equal(outputOf(commit(repo)), undefined);
  });
}

test('Given_a_mutation_run_below_the_threshold_When_production_code_is_committed_Then_the_commit_is_denied_naming_the_score', async () => {
  const repo = await repoWith();
  await stage(repo, 'src/Orders/PlaceOrder.cs');
  recordRun(repo, 'dotnet test', green);
  recordRun(repo, 'dotnet stryker --since --break-at 80', strykerNet('79.99'));

  const output = outputOf(commit(repo))?.hookSpecificOutput;

  assert.equal(output?.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /79\.99 % is below the threshold of 80 %/);
});
