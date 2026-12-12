import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const emptyHome = mkdtempSync(join(tmpdir(), 'toolkit-hints-home-'));

const hint = (prompt, cwd = hooks) => {
  const result = spawnSync('node', [join(hooks, 'skill-hints.mjs')], {
    input: JSON.stringify({ session_id: 's1', hook_event_name: 'UserPromptSubmit', cwd, prompt }),
    encoding: 'utf8',
    env: { ...process.env, HOME: emptyHome },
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

const repoEnabling = (enabledPlugins) => {
  const repo = mkdtempSync(join(tmpdir(), 'toolkit-hints-repo-'));
  mkdirSync(join(repo, '.claude'));
  writeFileSync(join(repo, '.claude/settings.json'), JSON.stringify({ enabledPlugins }));
  return repo;
};

test('Given_toolkit_dotnet_enabled_When_a_prompt_names_dotnet_or_csharp_Then_the_dotnet_skill_is_hinted', () => {
  const repo = repoEnabling({ 'toolkit-dotnet@engineering-toolkit': true });

  for (const prompt of ['Which .NET version do we target?', 'Write this in C# please.', 'Add a csproj.']) {
    assert.equal(hint(prompt, repo)?.additionalContext, 'toolkit hint: this may need the `toolkit-dotnet:dotnet` skill.');
  }
});

test('Given_toolkit_dotnet_not_enabled_When_a_prompt_names_csharp_Then_no_dotnet_hint_is_given', () => {
  const repo = repoEnabling({ 'toolkit-go@engineering-toolkit': true });

  assert.equal(hint('Write this in C# please.', repo), undefined);
});

test('Given_toolkit_go_enabled_When_a_prompt_names_go_code_Then_the_go_skill_is_hinted', () => {
  const repo = repoEnabling({ 'toolkit-go@engineering-toolkit': true });

  for (const prompt of ['Bump go.mod to 1.25.', 'Write the handler in Go.', 'Is this goroutine leaking?', 'Use golang idioms.']) {
    assert.equal(hint(prompt, repo)?.additionalContext, 'toolkit hint: this may need the `toolkit-go:go` skill.');
  }
});

test('Given_toolkit_go_enabled_When_a_prompt_says_go_ahead_Then_no_go_hint_is_given', () => {
  const repo = repoEnabling({ 'toolkit-go@engineering-toolkit': true });

  assert.equal(hint('Yes, go ahead.', repo), undefined);
});

test('Given_toolkit_frontend_enabled_When_a_prompt_names_frontend_work_Then_the_frontend_skill_is_hinted', () => {
  const repo = repoEnabling({ 'toolkit-frontend@engineering-toolkit': true });

  for (const prompt of ['Add a Svelte component for the cart.', 'Write a Playwright page object.', 'Is this React hook right?', 'Fix the login page layout.']) {
    assert.equal(hint(prompt, repo)?.additionalContext, 'toolkit hint: this may need the `toolkit-frontend:frontend` skill.');
  }
});

test('Given_toolkit_frontend_not_enabled_When_a_prompt_names_svelte_Then_no_frontend_hint_is_given', () => {
  const repo = repoEnabling({ 'toolkit-go@engineering-toolkit': true });

  assert.equal(hint('Add a Svelte component for the cart.', repo), undefined);
});

test('Given_toolkit_infra_enabled_When_a_prompt_names_kubernetes_work_Then_the_kubernetes_skill_is_hinted', () => {
  const repo = repoEnabling({ 'toolkit-infra@engineering-toolkit': true });

  for (const prompt of ['Add a prod overlay for the api.', 'Raise the pod memory limit.', 'Why does kustomize build fail?']) {
    assert.equal(hint(prompt, repo)?.additionalContext, 'toolkit hint: this may need the `toolkit-infra:kubernetes` skill.');
  }
});

test('Given_toolkit_infra_enabled_When_a_prompt_names_bicep_work_Then_the_bicep_skill_is_hinted', () => {
  const repo = repoEnabling({ 'toolkit-infra@engineering-toolkit': true });

  for (const prompt of ['Add a storage account in Bicep.', 'Create the shop-dev-rg resource group.', 'Turn on managed identity for the key vault.']) {
    assert.equal(hint(prompt, repo)?.additionalContext, 'toolkit hint: this may need the `toolkit-infra:bicep` skill.');
  }
});

test('Given_toolkit_infra_not_enabled_When_a_prompt_names_bicep_Then_no_infra_hint_is_given', () => {
  const repo = repoEnabling({ 'toolkit-go@engineering-toolkit': true });

  assert.equal(hint('Add a storage account in Bicep.', repo), undefined);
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
