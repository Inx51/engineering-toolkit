import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hook = fileURLToPath(new URL('../plugins/toolkit/hooks/adr-prompt.mjs', import.meta.url));

const adrPrompt = {
  enabled: true,
  folder: 'docs/adr',
  not_worthy: [],
  manifests: {
    core: { image: ['**/Dockerfile'] },
    dotnet: { nuget: ['**/*.csproj', '**/Directory.Packages.props'] },
    frontend: { npm: ['**/package.json'] },
  },
};

const csproj = (...packages) =>
  `<Project Sdk="Microsoft.NET.Sdk">\n  <ItemGroup>\n${packages.map((p) => `    <PackageReference Include="${p}" />`).join('\n')}\n  </ItemGroup>\n</Project>\n`;

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

/** A git repo on main with the settings cache and the given files committed; returns its path. */
const repoWith = async (files = {}, settings = adrPrompt) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-prompt-'));
  git(repo, 'init', '--quiet', '-b', 'main');
  await writeFile(join(repo, '.gitignore'), '.toolkit/cache/\n');
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify({ adr_prompt: settings }));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(repo, path)), { recursive: true });
    await writeFile(join(repo, path), content);
  }
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'start');
  return repo;
};

const run = (repo, tool_name, tool_input, session_id = 's1') =>
  spawnSync('node', [hook], { input: JSON.stringify({ session_id, cwd: repo, hook_event_name: 'PreToolUse', tool_name, tool_input }), encoding: 'utf8' });

const outputOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout).hookSpecificOutput : undefined;
};

const bash = (repo, command, session) => outputOf(run(repo, 'Bash', { command }, session));

const api = 'src/Api/Api.csproj';

// ---- Install commands

test('Given_a_new_package_no_ADR_covers_When_installing_it_Then_the_user_is_asked_and_Claude_is_told_to_offer_the_ADR', async () => {
  const repo = await repoWith({ 'web/package.json': JSON.stringify({ dependencies: { react: '^19.0.0' } }) });

  const output = bash(repo, 'cd web && npm install left-pad');

  assert.equal(output.permissionDecision, 'ask');
  assert.match(output.permissionDecisionReason, /^New dependency npm:left-pad has no ADR \(DEC-01\)\. Yes: install, then Claude offers the ADR\. No: stop; tell Claude to skip or why\. If no one can answer \(headless\), Claude writes the ADR first and retries\.$/);
  assert.match(output.additionalContext, /toolkit:adr/);
  assert.match(output.additionalContext, /npm:left-pad/);
});

test('Given_several_uncovered_packages_When_installing_them_Then_one_ask_names_them_all', async () => {
  const repo = await repoWith({ 'web/package.json': '{}' });

  const output = bash(repo, 'npm i left-pad @tanstack/react-query');

  assert.match(output.permissionDecisionReason, /^New dependencies npm:left-pad, npm:@tanstack\/react-query have no ADR \(DEC-01\)/);
});

test('Given_a_package_already_referenced_When_installing_another_version_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj('Polly') });

  assert.equal(bash(repo, 'dotnet add src/Api/Api.csproj package Polly --version 8.6.0'), undefined);
});

test('Given_a_package_of_a_family_in_use_When_installing_it_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj('Microsoft.EntityFrameworkCore') });

  assert.equal(bash(repo, 'dotnet add package Microsoft.EntityFrameworkCore.Design'), undefined);
});

test('Given_a_catalogue_default_When_installing_it_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj() });

  assert.equal(bash(repo, 'dotnet add package TngTech.ArchUnitNET.xUnitV3'), undefined);
});

test('Given_an_ADR_in_the_working_tree_covering_the_family_When_installing_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj() });
  await mkdir(join(repo, 'docs/adr'), { recursive: true });
  await writeFile(join(repo, 'docs/adr/0001-polly.md'), '---\ndate: 2026-12-15\ncovers: [nuget:Polly*]\n---\n# ADR-0001: Polly\n');

  assert.equal(bash(repo, 'dotnet add package Polly.Extensions'), undefined);
});

test('Given_a_superseded_ADR_covering_the_package_When_installing_Then_the_user_is_asked', async () => {
  const repo = await repoWith({
    [api]: csproj(),
    'docs/adr/0001-polly.md': '---\ndate: 2026-12-15\ncovers: [nuget:Polly*]\n---\n# ADR-0001: Polly\n',
    'docs/adr/0002-resilience.md': '---\ndate: 2026-12-16\nsupersedes: [ADR-0001]\ncovers: [nuget:Microsoft.Extensions.Http.Resilience]\n---\n# ADR-0002: Resilience\n',
  });

  assert.equal(bash(repo, 'dotnet add package Polly').permissionDecision, 'ask');
});

test('Given_a_not_worthy_entry_When_installing_a_package_it_covers_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj() }, { ...adrPrompt, not_worthy: [{ covers: ['nuget:Humanizer*'], reason: 'display only' }] });

  assert.equal(bash(repo, 'dotnet add package Humanizer.Core'), undefined);
});

test('Given_a_skip_once_in_this_session_When_installing_Then_nothing_is_asked_and_another_session_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj() });
  await mkdir(join(repo, '.toolkit/cache/adr'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/adr/s1.json'), JSON.stringify({ skipped: ['nuget:Refit'] }));

  assert.equal(bash(repo, 'dotnet add package Refit', 's1'), undefined);
  assert.equal(bash(repo, 'dotnet add package Refit', 's2').permissionDecision, 'ask');
});

test('Given_the_ADR_prompt_disabled_or_no_settings_cache_When_installing_Then_nothing_is_asked', async () => {
  const off = await repoWith({ [api]: csproj() }, { ...adrPrompt, enabled: false });
  const bare = await mkdtemp(join(tmpdir(), 'toolkit-adr-prompt-'));

  assert.equal(bash(off, 'dotnet add package Refit'), undefined);
  assert.equal(bash(bare, 'npm install left-pad'), undefined);
});

test('Given_a_stack_without_manifests_in_the_settings_When_installing_with_its_tool_Then_nothing_is_asked', async () => {
  const repo = await repoWith({}, { ...adrPrompt, manifests: { core: adrPrompt.manifests.core } });

  assert.equal(bash(repo, 'npm install left-pad'), undefined);
});

test('Given_the_PowerShell_tool_When_installing_Then_it_is_read_like_Bash', async () => {
  const repo = await repoWith({ [api]: csproj() });

  assert.equal(outputOf(run(repo, 'PowerShell', { command: 'dotnet add package Refit' })).permissionDecision, 'ask');
});

// ---- Manifest edits

test('Given_an_Edit_adding_a_PackageReference_When_editing_the_csproj_Then_the_user_is_asked', async () => {
  const repo = await repoWith({ [api]: csproj('Polly') });

  const output = outputOf(run(repo, 'Edit', {
    file_path: join(repo, api),
    old_string: '<PackageReference Include="Polly" />',
    new_string: '<PackageReference Include="Polly" />\n    <PackageReference Include="Refit" />',
  }));

  assert.match(output.permissionDecisionReason, /^New dependency nuget:Refit has no ADR/);
});

test('Given_an_Edit_changing_only_a_version_When_editing_the_manifest_Then_nothing_is_asked', async () => {
  const repo = await repoWith({ 'web/package.json': JSON.stringify({ dependencies: { react: '^18.0.0' } }, null, 2) });

  assert.equal(outputOf(run(repo, 'Edit', { file_path: join(repo, 'web/package.json'), old_string: '^18.0.0', new_string: '^19.0.0' })), undefined);
});

test('Given_a_Write_of_a_new_Dockerfile_with_a_new_base_image_When_writing_Then_the_user_is_asked', async () => {
  const repo = await repoWith({ 'src/Api/Dockerfile': 'FROM mcr.microsoft.com/dotnet/aspnet:10.0\n' });

  const output = outputOf(run(repo, 'Write', {
    file_path: join(repo, 'tools/Dockerfile'),
    content: 'FROM mcr.microsoft.com/dotnet/aspnet:10.0\nFROM python:3.13-slim\n',
  }));

  assert.match(output.permissionDecisionReason, /^New dependency image:python has no ADR/);
});

test('Given_a_MultiEdit_adding_two_dependencies_When_editing_package_json_Then_both_are_named', async () => {
  const repo = await repoWith({ 'package.json': '{\n  "dependencies": {\n    "react": "^19.0.0"\n  }\n}\n' });

  const output = outputOf(run(repo, 'MultiEdit', {
    file_path: join(repo, 'package.json'),
    edits: [
      { old_string: '"react": "^19.0.0"', new_string: '"react": "^19.0.0",\n    "zod": "^4.0.0"' },
      { old_string: '"zod": "^4.0.0"', new_string: '"zod": "^4.0.0",\n    "dayjs": "^1.0.0"' },
    ],
  }));

  assert.match(output.permissionDecisionReason, /npm:zod, npm:dayjs/);
});

test('Given_a_file_that_is_no_manifest_When_writing_it_Then_nothing_is_asked', async () => {
  const repo = await repoWith({});

  assert.equal(outputOf(run(repo, 'Write', { file_path: join(repo, 'README.md'), content: 'npm install left-pad' })), undefined);
});

// ---- Append-only ADRs (DEC-02)

const adr = '---\ndate: 2026-12-15\n---\n# ADR-0001: X\n';

test('Given_an_ADR_on_the_trunk_When_editing_or_deleting_it_Then_it_is_denied', async () => {
  const repo = await repoWith({ 'docs/adr/0001-x.md': adr });
  const path = join(repo, 'docs/adr/0001-x.md');

  for (const output of [
    outputOf(run(repo, 'Edit', { file_path: path, old_string: 'X', new_string: 'Y' })),
    outputOf(run(repo, 'Write', { file_path: path, content: adr })),
    bash(repo, 'rm docs/adr/0001-x.md'),
    bash(repo, 'git rm -q docs/adr/0001-x.md'),
  ]) {
    assert.equal(output.permissionDecision, 'deny');
    assert.equal(output.permissionDecisionReason, 'ADRs are append-only: write a new one that supersedes it (DEC-02).');
  }
});

test('Given_an_ADR_only_on_a_branch_or_not_committed_When_editing_it_Then_it_is_allowed', async () => {
  const repo = await repoWith({});
  git(repo, 'checkout', '--quiet', '-b', 'feature');
  await mkdir(join(repo, 'docs/adr'), { recursive: true });
  await writeFile(join(repo, 'docs/adr/0001-x.md'), adr);
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'adr on a branch');
  await writeFile(join(repo, 'docs/adr/0002-y.md'), adr);

  assert.equal(outputOf(run(repo, 'Edit', { file_path: join(repo, 'docs/adr/0001-x.md'), old_string: 'X', new_string: 'Y' })), undefined);
  assert.equal(outputOf(run(repo, 'Edit', { file_path: join(repo, 'docs/adr/0002-y.md'), old_string: 'X', new_string: 'Y' })), undefined);
});

test('Given_an_ADR_on_the_trunk_When_reading_it_from_the_shell_Then_nothing_is_denied', async () => {
  const repo = await repoWith({ 'docs/adr/0001-x.md': adr });

  assert.equal(bash(repo, 'git log -- docs/adr/0001-x.md && cat docs/adr/0001-x.md'), undefined);
  assert.equal(bash(repo, 'sed -i s/X/Y/ docs/adr/0001-x.md').permissionDecision, 'deny');
});
