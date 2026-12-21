import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));
const { hostOf, normalizeEvent, formatOutput } = await import(`${hooks}lib/host.mjs`);

test('Given_no_host_variable_When_the_host_is_read_Then_it_is_claude', () => {
  assert.equal(hostOf({}), 'claude');
});

test('Given_TOOLKIT_HOST_copilot_When_the_host_is_read_Then_it_is_copilot', () => {
  assert.equal(hostOf({ TOOLKIT_HOST: 'copilot' }), 'copilot');
});

test('Given_a_copilot_PostToolUse_event_When_it_is_normalized_Then_the_tool_output_is_the_tool_response', () => {
  const event = { hook_event_name: 'PostToolUse', tool_name: 'Bash', tool_result: { result_type: 'success', text_result_for_llm: 'Passed!' } };

  const normalized = normalizeEvent(event, 'copilot');

  assert.equal(normalized.tool_response, 'Passed!');
  assert.equal(normalized.tool_name, 'Bash');
});

test('Given_a_claude_event_When_it_is_normalized_Then_it_is_unchanged', () => {
  const event = { tool_name: 'Bash', tool_response: { stdout: 'x' } };

  assert.deepEqual(normalizeEvent(event, 'claude'), event);
});

test('Given_a_hook_specific_output_When_it_is_formatted_for_copilot_Then_its_fields_are_top_level', () => {
  const output = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: 'no' } };

  assert.deepEqual(formatOutput(output, 'copilot'), { permissionDecision: 'deny', permissionDecisionReason: 'no' });
});

test('Given_a_hook_specific_output_When_it_is_formatted_for_claude_Then_it_is_unchanged', () => {
  const output = { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny' } };

  assert.deepEqual(formatOutput(output, 'claude'), output);
});

test('Given_a_system_message_When_it_is_formatted_for_copilot_Then_it_is_kept', () => {
  assert.deepEqual(formatOutput({ systemMessage: 'x' }, 'copilot'), { systemMessage: 'x' });
});

const gateRepo = async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-host-'));
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(
    join(repo, '.toolkit/cache/settings.json'),
    JSON.stringify({ tdd_gate: { enabled: true, refactor_marker: 'tdd:refactor', test_commands: {}, production_globs: { x: ['src/**/*.cs'] }, never_blocked_globs: {} } }),
  );
  return repo;
};

test('Given_a_copilot_PreToolUse_event_When_the_tdd_gate_denies_Then_stdout_is_the_flat_copilot_decision', async () => {
  const repo = await gateRepo();
  const event = { hook_event_name: 'PreToolUse', session_id: 's', cwd: repo, tool_name: 'Write', tool_input: { file_path: join(repo, 'src/A.cs') } };

  const result = spawnSync('node', [`${hooks}tdd-gate.mjs`, 'guard'], {
    input: JSON.stringify(event),
    encoding: 'utf8',
    env: { ...process.env, TOOLKIT_HOST: 'copilot' },
  });

  const output = JSON.parse(result.stdout);
  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /TDD gate/);
  assert.equal(output.hookSpecificOutput, undefined);
});

test('Given_a_copilot_session_start_When_the_loader_runs_Then_additionalContext_is_top_level', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-host-'));
  const result = spawnSync('node', [`${hooks}load-profiles.mjs`], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', session_id: 's', cwd: repo, source: 'startup' }),
    encoding: 'utf8',
    env: { ...process.env, TOOLKIT_HOST: 'copilot', HOME: repo },
  });

  const output = JSON.parse(result.stdout);
  assert.equal(typeof output.additionalContext, 'string');
  assert.equal(output.hookSpecificOutput, undefined);
});
