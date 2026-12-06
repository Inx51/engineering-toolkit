import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProfiles } from '../plugins/toolkit/hooks/lib/profile-loader.mjs';
import { scanWorkspace } from '../plugins/toolkit/hooks/lib/workspace-scan.mjs';

const pluginRoot = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
const load = (cwd) => loadProfiles({ cwd, pluginRoot, isPluginEnabled: () => true });

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
const commit = (repo, message) =>
  git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '--allow-empty', '-m', message);

const WORKSPACE_MD = '# Workspace\n\n## Systems\n\n- ordering: api, web\n\n## Repos\n\n- api: app (scan 2026-12-06 abc1234)\n';

/** A root holding committed repos `api` and `web`, scanned, with a workspace.md. */
const scannedWorkspace = async (workspaceMd = WORKSPACE_MD) => {
  const root = await mkdtemp(join(tmpdir(), 'toolkit-workspace-'));
  for (const name of ['api', 'web']) {
    await mkdir(join(root, name));
    git(join(root, name), 'init', '--quiet');
    commit(join(root, name), 'init');
  }
  await scanWorkspace(root);
  await writeFile(join(root, '.toolkit/cache/workspace.md'), workspaceMd);
  return root;
};

test('Given_a_scanned_workspace_When_a_session_starts_at_the_root_Then_each_repo_index_and_workspace_md_are_injected', async () => {
  const root = await scannedWorkspace();

  const injected = await load(root);

  assert.match(injected, /^## Repo: api$/m);
  assert.match(injected, /^## Repo: web$/m);
  assert.ok(injected.includes(WORKSPACE_MD), injected);
  assert.ok(!/changed since the last scan/i.test(injected));
});

test('Given_a_repo_under_a_scanned_root_When_a_session_starts_in_it_Then_the_workspace_md_is_injected_too', async () => {
  const root = await scannedWorkspace();

  const injected = await load(join(root, 'api'));

  assert.ok(injected.includes(WORKSPACE_MD), injected);
  assert.ok(!injected.includes('## Repo: web'));
});

test('Given_repos_whose_HEAD_moved_or_that_are_new_since_the_scan_When_a_session_starts_Then_one_line_names_them', async () => {
  const root = await scannedWorkspace();
  commit(join(root, 'web'), 'change');
  await mkdir(join(root, 'billing'));
  git(join(root, 'billing'), 'init', '--quiet');

  const injected = await load(root);

  const lines = injected.split('\n').filter((line) => /changed since the last scan/i.test(line));
  assert.equal(lines.length, 1, injected);
  assert.match(lines[0], /: billing, web\b/);
});

test('Given_a_workspace_md_over_8000_chars_When_a_session_starts_Then_only_its_systems_list_and_path_are_injected', async () => {
  const big = `# Workspace\n\n## Systems\n\n- ordering: api, web\n\n## Repos\n\n${'- filler line for size\n'.repeat(400)}`;
  const root = await scannedWorkspace(big);

  const injected = await load(root);

  assert.ok(injected.includes('## Systems\n\n- ordering: api, web\n'), injected);
  assert.ok(!injected.includes('filler line'));
  assert.ok(injected.includes(join(root, '.toolkit/cache/workspace.md')));
});

test('Given_no_workspace_cache_When_a_session_starts_Then_no_workspace_part_is_injected', async () => {
  const bare = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  git(bare, 'init', '--quiet');

  const injected = await load(bare);

  assert.ok(!/workspace/i.test(injected), injected);
});
