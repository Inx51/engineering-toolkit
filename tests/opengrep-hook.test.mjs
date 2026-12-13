import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));
const dotnetRules = fileURLToPath(
  new URL('../plugins/toolkit-dotnet/skills/scaffold/templates/opengrep/dotnet/', import.meta.url),
);

const hasOpengrep = spawnSync('opengrep', ['--version']).status === 0;
const needsOpengrep = { skip: !hasOpengrep && 'opengrep is not installed' };

const enabled = { opengrep: { enabled: true, rules: { dotnet: '.toolkit/opengrep/dotnet' } } };

const repoWith = async (settings = enabled, { rules = true } = {}) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-opengrep-'));
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(settings));
  if (rules) await cp(dotnetRules, join(repo, '.toolkit/opengrep/dotnet'), { recursive: true });
  return repo;
};

const written = async (repo, file, content) => {
  await mkdir(dirname(join(repo, file)), { recursive: true });
  await writeFile(join(repo, file), content);
  return join(repo, file);
};

const check = (cwd, filePath, { env = process.env, session = 's1', tool = 'Write' } = {}) => {
  const result = spawnSync(process.execPath, [join(hooks, 'opengrep.mjs')], {
    input: JSON.stringify({
      session_id: session,
      cwd,
      hook_event_name: 'PostToolUse',
      tool_name: tool,
      tool_input: { file_path: filePath },
    }),
    encoding: 'utf8',
    env,
  });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : undefined;
};

const primaryConstructor = 'namespace Orders;\n\ninternal sealed class OrderService(IOrders orders)\n{\n}\n';
const clean = 'namespace Orders;\n\ninternal sealed class OrderService\n{\n}\n';

test('Given_dotnet_rules_When_a_written_file_breaks_one_Then_the_hook_blocks_with_file_line_rule_and_message', needsOpengrep, async () => {
  const repo = await repoWith();
  const file = await written(repo, 'src/Orders/OrderService.cs', primaryConstructor);

  const output = check(repo, file, { tool: 'Edit' });

  assert.equal(output?.decision, 'block');
  assert.match(output.reason, /src\/Orders\/OrderService\.cs:3/);
  assert.match(output.reason, /dotnet\.no-primary-constructors/);
  assert.match(output.reason, /NET-21/);
});

test('Given_dotnet_rules_When_a_written_file_breaks_none_Then_the_hook_is_silent', needsOpengrep, async () => {
  const repo = await repoWith();
  const file = await written(repo, 'src/Orders/OrderService.cs', clean);

  assert.equal(check(repo, file), undefined);
});

test('Given_a_session_at_a_workspace_root_When_a_file_in_a_repo_is_written_Then_that_repos_rules_apply', needsOpengrep, async () => {
  const repo = await repoWith();
  const file = await written(repo, 'src/Orders/OrderService.cs', primaryConstructor);

  const output = check(dirname(repo), file);

  assert.equal(output?.decision, 'block');
});

const silentSetups = {
  opengrep_disabled: [{ opengrep: { enabled: false, rules: { dotnet: '.toolkit/opengrep/dotnet' } } }, {}],
  no_rule_folder_committed_yet: [enabled, { rules: false }],
  no_rules_configured: [{ opengrep: { enabled: true } }, {}],
  no_settings_key: [{}, {}],
};

for (const [situation, [settings, options]] of Object.entries(silentSetups)) {
  test(`Given_${situation}_When_a_file_breaking_a_rule_is_written_Then_the_hook_is_silent`, async () => {
    const repo = await repoWith(settings, options);
    const file = await written(repo, 'src/Orders/OrderService.cs', primaryConstructor);

    assert.equal(check(repo, file), undefined);
  });
}

test('Given_opengrep_not_installed_When_files_are_written_Then_it_warns_once_per_session_and_never_blocks', async () => {
  const repo = await repoWith();
  const file = await written(repo, 'src/Orders/OrderService.cs', primaryConstructor);
  const withoutOpengrep = { ...process.env, PATH: await mkdtemp(join(tmpdir(), 'toolkit-empty-path-')) };

  const first = check(repo, file, { env: withoutOpengrep });
  const second = check(repo, file, { env: withoutOpengrep });

  assert.equal(first?.decision, undefined);
  assert.match(first?.systemMessage ?? '', /Opengrep is not installed/);
  assert.match(first?.systemMessage ?? '', /Opengrep 2\.1\.0: download it from https:\/\/github\.com\/opengrep\/opengrep\/releases\/tag\/v2\.1\.0/);
  assert.equal(second, undefined);
});

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_opengrep_runs_after_file_writes', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  const entry = registered.PostToolUse.find((candidate) => candidate.matcher === 'Write|Edit|MultiEdit');

  assert.deepEqual(entry?.hooks, [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/opengrep.mjs"' }]);
});
