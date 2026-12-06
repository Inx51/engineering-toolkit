import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

test('Given_a_prompt_matching_two_skills_When_it_is_submitted_Then_both_are_named_in_one_line', () => {
  const output = hint('Only the owner may call the cancel endpoint; check the permission.');

  assert.equal(
    output?.additionalContext,
    'toolkit hint: this may need the `toolkit:api` or `toolkit:security` skills.',
  );
});

const silentPrompts = {
  without_a_keyword: 'Make the button blue.',
  with_a_keyword_inside_a_longer_word: 'Fix the login page typo.',
};

for (const [situation, prompt] of Object.entries(silentPrompts)) {
  test(`Given_a_prompt_${situation}_When_it_is_submitted_Then_no_hint_is_given`, () => {
    assert.equal(hint(prompt), undefined);
  });
}

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_the_hints_run_on_every_prompt', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  assert.deepEqual(registered.UserPromptSubmit, [
    { hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/skill-hints.mjs"' }] },
  ]);
});
