import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
const hook = join(pluginRoot, 'hooks/load-profiles.mjs');

const fakeHome = async () => {
  const home = await mkdtemp(join(tmpdir(), 'toolkit-home-'));
  await mkdir(join(home, '.claude/plugins'), { recursive: true });
  await writeFile(
    join(home, '.claude/settings.json'),
    JSON.stringify({ enabledPlugins: { 'toolkit@engineering-toolkit': true, 'toolkit-dotnet@engineering-toolkit': true } }),
  );
  await writeFile(
    join(home, '.claude/plugins/installed_plugins.json'),
    JSON.stringify({ version: 2, plugins: { 'toolkit@engineering-toolkit': [{ gitCommitSha: 'abc1234def' }] } }),
  );
  return home;
};

const runHook = (home, cwd) =>
  spawnSync('node', [hook], {
    input: JSON.stringify({ hook_event_name: 'SessionStart', source: 'startup', cwd }),
    env: { ...process.env, HOME: home, CLAUDE_PLUGIN_ROOT: pluginRoot },
    encoding: 'utf8',
  });

test('Given_a_session_start_in_a_repo_When_the_hook_runs_Then_it_injects_the_index_for_the_enabled_stacks', async () => {
  const home = await fakeHome();
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });

  const result = runHook(home, repo);

  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout).hookSpecificOutput;
  assert.equal(output.hookEventName, 'SessionStart');
  assert.match(output.additionalContext, /^- default\/core\n- default\/dotnet\n\n/m);
});

test('Given_the_toolkit_installed_from_git_When_the_hook_runs_Then_Default_parts_name_its_commit', async () => {
  const home = await fakeHome();
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });

  runHook(home, repo);

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.match(cached, /^<!-- Profile: default\/core \(toolkit@abc1234\) -->/);
});

test('Given_a_broken_profile_list_When_the_hook_runs_Then_the_session_starts_with_a_warning_instead_of_an_error', async () => {
  const home = await fakeHome();
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
  await mkdir(join(repo, '.toolkit'));
  await writeFile(join(repo, '.toolkit/profiles.json'), '{ "profiles": [ "default", ');

  const result = runHook(home, repo);

  assert.equal(result.status, 0, result.stderr);
  const { additionalContext } = JSON.parse(result.stdout).hookSpecificOutput;
  assert.match(additionalContext, /^Warning: the toolkit could not load its Profiles: .+/);
});

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_SessionStart_runs_the_loader_on_every_session_source', async () => {
  const { hooks } = JSON.parse(await readFile(join(pluginRoot, 'hooks/hooks.json'), 'utf8'));

  const [registration] = hooks.SessionStart;
  assert.equal(registration.matcher, 'startup|resume|clear|compact');
  assert.deepEqual(registration.hooks, [
    { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/load-profiles.mjs"' },
  ]);
});
