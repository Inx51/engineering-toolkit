import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const pluginRoot = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
const script = join(pluginRoot, 'skills/scan-workspace/scan.mjs');

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const newRoot = () => mkdtemp(join(tmpdir(), 'toolkit-workspace-'));

/** A committed repo under root holding the given files (path → content). */
const repoWith = async (root, name, files) => {
  const repo = join(root, name);
  await mkdir(repo, { recursive: true });
  git(repo, 'init', '--quiet');
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(repo, path)), { recursive: true });
    await writeFile(join(repo, path), content);
  }
  git(repo, 'add', '-A');
  git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '--allow-empty', '-m', 'init');
  return repo;
};

const run = (...args) => spawnSync('node', [script, ...args], { encoding: 'utf8' });

const scanOf = async (root) => JSON.parse(await readFile(join(root, '.toolkit/cache/scan.json'), 'utf8'));

test('Given_a_root_with_repos_of_every_role_When_the_scan_runs_Then_scan_json_lists_each_repo_with_its_roles_head_and_date', async () => {
  const root = await newRoot();
  const ordering = await repoWith(root, 'ordering', {
    'Ordering.sln': '',
    'src/Ordering.Api/Ordering.Api.csproj': '<Project />',
    '.github/workflows/build.yml': 'on: push',
  });
  await repoWith(root, 'web', { 'package.json': JSON.stringify({ dependencies: { svelte: '^5.0.0' } }) });
  await repoWith(root, 'deploy', { 'overlays/dev/kustomization.yaml': 'resources: []', 'azure-pipelines.yml': 'trigger: none' });
  await repoWith(root, 'infra', { 'main.bicep': '', 'pipelines/infra.yml': 'stages: []' });
  await repoWith(root, 'notes', { 'README.md': '# notes' });

  const result = run(root);

  assert.equal(result.status, 0, result.stderr);
  const scan = await scanOf(root);
  assert.match(scan.scanned, /^\d{4}-\d{2}-\d{2}$/);
  assert.deepEqual(
    scan.repos.map(({ name, roles }) => [name, roles]),
    [
      ['deploy', ['ci', 'kubernetes']],
      ['infra', ['bicep', 'ci']],
      ['notes', []],
      ['ordering', ['app', 'ci']],
      ['web', ['frontend']],
    ],
  );
  assert.equal(scan.repos.find((repo) => repo.name === 'ordering').head, git(ordering, 'rev-parse', 'HEAD'));
});

test('Given_a_root_with_one_repo_When_asking_for_the_root_Then_the_script_answers_ask_with_the_parent', async () => {
  const root = await newRoot();
  const repo = await repoWith(root, 'only', {});

  const result = run('root', repo);

  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { ask: root });
});

test('Given_a_folder_holding_two_repos_When_asking_for_the_root_Then_it_is_the_root', async () => {
  const root = await newRoot();
  await repoWith(root, 'a', {});
  await repoWith(root, 'b', {});

  assert.deepEqual(JSON.parse(run('root', root).stdout), { root });
});

test('Given_a_scanned_workspace_When_asking_for_the_root_from_inside_a_repo_Then_it_is_the_folder_with_the_workspace_cache', async () => {
  const root = await newRoot();
  const repo = await repoWith(root, 'a', { 'src/x.txt': '' });
  await mkdir(join(root, '.toolkit/cache'), { recursive: true });
  await writeFile(join(root, '.toolkit/cache/workspace.md'), '# Workspace\n');

  assert.deepEqual(JSON.parse(run('root', join(repo, 'src')).stdout), { root });
});

test('Given_ignored_build_output_with_marker_files_When_the_scan_runs_Then_they_add_no_role', async () => {
  const root = await newRoot();
  await repoWith(root, 'lib', { '.gitignore': 'node_modules/\n', 'README.md': '' });
  await mkdir(join(root, 'lib/node_modules/x'), { recursive: true });
  await writeFile(join(root, 'lib/node_modules/x/go.mod'), 'module x');
  await repoWith(root, 'tool', { 'package.json': JSON.stringify({ devDependencies: { typescript: '5' } }) });

  run(root);

  assert.deepEqual((await scanOf(root)).repos.map((repo) => repo.roles), [[], []]);
});

test('Given_a_scan_When_it_runs_Then_the_workspace_cache_stays_out_of_git_status', async () => {
  const root = await newRoot();
  git(root, 'init', '--quiet');
  await repoWith(root, 'a', {});
  await repoWith(root, 'b', {});

  run(root);

  assert.equal(await readFile(join(root, '.toolkit/cache/.gitignore'), 'utf8'), '*\n');
});
