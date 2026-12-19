import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../plugins/toolkit/hooks/tdd-gate.mjs', import.meta.url));

const dotnetSettings = {
  tdd_gate: {
    enabled: true,
    refactor_marker: 'tdd:refactor',
    test_commands: { dotnet: ['dotnet test'] },
    production_globs: { dotnet: ['**/*.cs'] },
    never_blocked_globs: { core: ['**/*.md'], dotnet: ['**/*.Tests/**'] },
  },
};

const repoWith = async (settings = dotnetSettings) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-tdd-'));
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(settings));
  return repo;
};

const runGate = (mode, event) =>
  spawnSync('node', [hook, mode], { input: JSON.stringify({ session_id: 's1', ...event }), encoding: 'utf8' });

const guard = (repo, tool_name, tool_input) =>
  runGate('guard', { hook_event_name: 'PreToolUse', cwd: repo, tool_name, tool_input });

const decisionOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
};

test('Given_no_test_run_When_production_code_is_written_Then_the_write_is_denied', async () => {
  const repo = await repoWith();

  const output = decisionOf(guard(repo, 'Write', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.equal(output.hookEventName, 'PreToolUse');
  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /src\/Orders\/Order\.cs/);
});

const record = (repo, command, stdout) =>
  runGate('record', {
    hook_event_name: 'PostToolUse',
    cwd: repo,
    tool_name: 'Bash',
    tool_input: { command },
    tool_response: { stdout, stderr: '' },
  });

test('Given_a_red_test_run_When_production_code_is_written_Then_the_write_is_allowed', async () => {
  const repo = await repoWith();
  record(repo, 'dotnet test', 'Failed!  - Failed:     1, Passed:     4, Skipped:     0, Total:     5');

  const output = decisionOf(guard(repo, 'Write', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.equal(output, undefined);
});

test('Given_a_green_run_after_red_When_production_code_is_written_Then_the_write_is_denied_as_green', async () => {
  const repo = await repoWith();
  record(repo, 'dotnet test', 'Failed!  - Failed:     1, Passed:     4, Skipped:     0, Total:     5');
  record(repo, 'dotnet test', 'Passed!  - Failed:     0, Passed:     5, Skipped:     0, Total:     5');

  const output = decisionOf(guard(repo, 'Edit', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /last test run in this session is 'green'/);
});

const red = 'Failed!  - Failed:     1, Passed:     4, Skipped:     0, Total:     5';
const green = 'Passed!  - Failed:     0, Passed:     5, Skipped:     0, Total:     5';

test('Given_green_When_the_refactor_marker_is_echoed_Then_production_writes_are_allowed', async () => {
  const repo = await repoWith();
  record(repo, 'dotnet test', red);
  record(repo, 'dotnet test', green);
  record(repo, 'echo tdd:refactor', 'tdd:refactor');

  const output = decisionOf(guard(repo, 'Edit', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.equal(output, undefined);
});

test('Given_no_test_run_When_bash_redirects_into_production_code_Then_the_command_is_denied', async () => {
  const repo = await repoWith();

  const output = decisionOf(guard(repo, 'Bash', { command: "cat > src/Orders/Order.cs <<'CS'\nclass Order {}\nCS" }));

  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /src\/Orders\/Order\.cs/);
});

const bashWrites = {
  tee: 'echo "class Order {}" | tee -a src/Orders/Order.cs',
  sed: "sed -i 's/Old/New/' src/Orders/Order.cs",
  cp: 'cp -f /tmp/draft.cs src/Orders/Order.cs',
};

test('Given_no_test_run_When_bash_writes_to_a_path_in_a_shell_variable_Then_the_command_is_denied', async () => {
  const repo = await repoWith();

  const output = decisionOf(guard(repo, 'Bash', { command: 'cp /tmp/draft "$TARGET"' }));

  assert.equal(output?.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /\$TARGET/);
});

test('Given_no_test_run_When_a_git_command_mentions_a_redirect_Then_it_is_allowed', async () => {
  const repo = await repoWith();

  const output = decisionOf(guard(repo, 'Bash', { command: 'git commit -m "Rename: Old > src/Orders/Order.cs"' }));

  assert.equal(output, undefined);
});

test('Given_no_test_run_When_a_production_notebook_is_edited_Then_the_edit_is_denied', async () => {
  const repo = await repoWith({
    tdd_gate: { ...dotnetSettings.tdd_gate, production_globs: { python: ['**/*.ipynb'] } },
  });

  const output = decisionOf(guard(repo, 'NotebookEdit', { notebook_path: join(repo, 'src/report.ipynb') }));

  assert.equal(output?.permissionDecision, 'deny');
});

const recordedNotes = {
  red: [[red], /red recorded/],
  green: [[red, green], /green recorded/],
};

for (const [phase, [runs, note]] of Object.entries(recordedNotes)) {
  test(`Given_a_${phase}_test_run_When_it_is_recorded_Then_the_agent_is_told`, async () => {
    const repo = await repoWith();

    const results = runs.map((stdout) => record(repo, 'dotnet test', stdout));

    const output = decisionOf(results.at(-1));
    assert.equal(output?.hookEventName, 'PostToolUse');
    assert.match(output.additionalContext, note);
  });
}

test('Given_a_red_run_When_the_refactor_marker_is_echoed_Then_no_refactor_opens_and_the_agent_is_told_why', async () => {
  const repo = await repoWith();
  record(repo, 'dotnet test', red);

  const output = decisionOf(record(repo, 'echo tdd:refactor', 'tdd:refactor'));

  assert.match(output?.additionalContext ?? '', /refactor can only start after a green run/);
});

test('Given_green_When_the_refactor_marker_is_echoed_Then_the_agent_is_told_the_refactor_is_open', async () => {
  const repo = await repoWith();
  record(repo, 'dotnet test', green);

  const output = decisionOf(record(repo, 'echo tdd:refactor', 'tdd:refactor'));

  assert.match(output?.additionalContext ?? '', /refactor open/);
});

const nodeTestRuns = {
  spec_reporter_red: ['ℹ tests 5\nℹ pass 4\nℹ fail 1', /red recorded/],
  spec_reporter_green: ['ℹ tests 5\nℹ pass 5\nℹ fail 0', /green recorded/],
};

for (const [run, [stdout, note]] of Object.entries(nodeTestRuns)) {
  test(`Given_a_node_test_run_with_${run}_output_When_it_is_recorded_Then_its_result_is_read`, async () => {
    const repo = await repoWith({ tdd_gate: { ...dotnetSettings.tdd_gate, test_commands: { node: ['node --test'] } } });

    const output = decisionOf(record(repo, 'node --test', stdout));

    assert.match(output?.additionalContext ?? '', note);
  });
}

test('Given_the_gate_switched_off_When_production_code_is_written_Then_the_write_is_allowed', async () => {
  const repo = await repoWith({ tdd_gate: { ...dotnetSettings.tdd_gate, enabled: false } });

  const output = decisionOf(guard(repo, 'Write', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.equal(output, undefined);
});

test('Given_the_gate_switched_off_When_a_test_run_finishes_Then_nothing_is_recorded', async () => {
  const repo = await repoWith({ tdd_gate: { ...dotnetSettings.tdd_gate, enabled: false } });

  const output = decisionOf(record(repo, 'dotnet test', red));

  assert.equal(output, undefined);
});

for (const mode of ['guard', 'record']) {
  test(`Given_a_repo_without_a_settings_cache_When_the_${mode}_runs_Then_it_lets_the_tool_call_through_silently`, async () => {
    const repo = await mkdtemp(join(tmpdir(), 'toolkit-tdd-'));

    const result = runGate(mode, {
      cwd: repo,
      tool_name: 'Bash',
      tool_input: { command: 'dotnet test' },
      tool_response: { stdout: red },
    });

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
  });
}

test('Given_a_broken_settings_cache_When_the_guard_runs_Then_the_call_passes_with_a_warning', async () => {
  const repo = await repoWith();
  await writeFile(join(repo, '.toolkit/cache/settings.json'), '{ "tdd_gate": ');

  const result = guard(repo, 'Write', { file_path: join(repo, 'src/Orders/Order.cs') });

  assert.equal(result.status, 0, result.stderr);
  assert.match(JSON.parse(result.stdout).systemMessage, /^TDD gate could not run: /);
});

const mentionedOnly = {
  heredoc_body: "cat <<'EOF' > /tmp/try.sh\ncp foo.cs \"$DEST\"\necho x > \"$OUT\"\nEOF",
  quoted_argument: 'echo "result > $OUT" | wc -c',
  inline_script: "node -e 'const f = (a) => a > $LIMIT'",
};

for (const [shape, command] of Object.entries(mentionedOnly)) {
  test(`Given_no_test_run_When_a_bash_${shape}_only_mentions_a_write_Then_the_command_is_allowed`, async () => {
    const repo = await repoWith();
    assert.equal(decisionOf(guard(repo, 'Bash', { command })), undefined);
  });
}

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_the_gate_records_bash_runs_and_guards_writes', async () => {
  const hooksFile = fileURLToPath(new URL('../plugins/toolkit/hooks/hooks.json', import.meta.url));
  const { hooks } = JSON.parse(await readFile(hooksFile, 'utf8'));

  const command = (mode) => ({ type: 'command', command: `node "\${CLAUDE_PLUGIN_ROOT}/hooks/tdd-gate.mjs" ${mode}` });
  assert.deepEqual(hooks.PostToolUse.find((registration) => registration.matcher === 'Bash'), {
    matcher: 'Bash',
    hooks: [command('record')],
  });
  const matcher = 'Write|Edit|MultiEdit|NotebookEdit|Bash';
  assert.deepEqual(hooks.PreToolUse.find((registration) => registration.matcher === matcher), {
    matcher,
    hooks: [command('guard')],
  });
});

test('Given_a_custom_refactor_marker_When_a_write_is_denied_Then_the_reason_names_that_marker', async () => {
  const repo = await repoWith({ tdd_gate: { ...dotnetSettings.tdd_gate, refactor_marker: 'refactor-now' } });

  const output = decisionOf(guard(repo, 'Write', { file_path: join(repo, 'src/Orders/Order.cs') }));

  assert.match(output.permissionDecisionReason, /`echo refactor-now`/);
});

for (const [writer, command] of Object.entries(bashWrites)) {
  test(`Given_no_test_run_When_bash_writes_production_code_with_${writer}_Then_the_command_is_denied`, async () => {
    const repo = await repoWith();

    const output = decisionOf(guard(repo, 'Bash', { command }));

    assert.equal(output?.permissionDecision, 'deny');
    assert.match(output.permissionDecisionReason, /src\/Orders\/Order\.cs/);
  });
}

test('Given_a_red_run_with_coloured_output_When_production_code_is_written_Then_the_write_is_allowed', async () => {
  const repo = await repoWith({ tdd_gate: { ...dotnetSettings.tdd_gate, test_commands: { frontend: ['npx vitest run'] }, production_globs: { frontend: ['src/**/*.ts'] } } });
  // vitest as CI prints it (CI=true turns colours on): codes inside the summary line.
  record(repo, 'npx vitest run', '\x1B[2m Test Files \x1B[22m \x1B[1m\x1B[31m1 failed\x1B[39m\x1B[22m\x1B[2m | \x1B[22m\x1B[1m\x1B[32m1 passed\x1B[39m\x1B[22m\x1B[90m (2)\x1B[39m');

  const output = decisionOf(guard(repo, 'Write', { file_path: join(repo, 'src/orders/discount.ts') }));

  assert.equal(output, undefined);
});
