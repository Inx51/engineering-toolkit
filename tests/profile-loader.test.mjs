import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadProfiles } from '../plugins/toolkit/hooks/lib/profile-loader.mjs';

const pluginRoot = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
const allEnabled = () => true;

const newRepo = async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
  return repo;
};

const listedProfiles = (index) => index.split('\n').filter((line) => line.startsWith('- ')).map((line) => line.split(' ')[1]);

test('Given_a_repo_without_a_profile_list_When_loading_Then_it_reads_the_default_group_in_order', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), [
    'default/core',
    'default/dotnet',
    'default/go',
    'default/frontend',
    'default/kubernetes',
    'default/bicep',
  ]);
});

test('Given_the_go_plugin_disabled_When_loading_Then_the_go_Profile_is_skipped', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: (plugin) => plugin !== 'toolkit-go' });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.ok(!listedProfiles(index).includes('default/go'));
  assert.equal(listedProfiles(index).length, 5);
});
