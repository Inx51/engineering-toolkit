import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const hint = (prompt) => {
  const result = spawnSync('node', [join(hooks, 'skill-hints.mjs')], {
    input: JSON.stringify({ session_id: 's1', hook_event_name: 'UserPromptSubmit', cwd: hooks, prompt }),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
};

test('Given_a_prompt_naming_an_endpoint_When_it_is_submitted_Then_the_api_skill_is_hinted', () => {
  const output = hint('Add an endpoint to cancel an order.');

  assert.equal(output?.hookEventName, 'UserPromptSubmit');
  assert.equal(output.additionalContext, 'toolkit hint: this may need the `toolkit:api` skill.');
});
