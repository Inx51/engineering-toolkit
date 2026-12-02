import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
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

test('Given_a_list_naming_one_default_stack_When_loading_Then_only_that_stack_is_read', async () => {
  const repo = await newRepo();
  await mkdir(join(repo, '.toolkit'));
  await writeFile(join(repo, '.toolkit/profiles.json'), JSON.stringify({ profiles: ['default/dotnet'] }));

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/dotnet']);
});

test('Given_a_path_entry_When_loading_Then_the_Profile_is_read_from_the_repo_under_its_name', async () => {
  const repo = await newRepo();
  await mkdir(join(repo, '.toolkit/profile'), { recursive: true });
  await writeFile(join(repo, '.toolkit/profile/profile.json'), JSON.stringify({ name: 'mailer', prefix: 'MLR' }));
  await writeFile(
    join(repo, '.toolkit/profiles.json'),
    JSON.stringify({ profiles: ['default/core', { path: '.toolkit/profile' }] }),
  );

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core', 'mailer']);
});

test('Given_an_absolute_path_entry_When_loading_Then_it_is_rejected_with_a_warning_and_the_rest_loads', async () => {
  const repo = await newRepo();
  await mkdir(join(repo, '.toolkit'));
  await writeFile(
    join(repo, '.toolkit/profiles.json'),
    JSON.stringify({ profiles: ['default/core', { path: '/home/someone/profile' }] }),
  );

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core']);
  assert.match(index, /^Warning: .*\/home\/someone\/profile.*absolute/m);
});

test('Given_the_default_group_When_loading_Then_each_area_file_is_cached_under_its_Profile_header', async () => {
  const repo = await newRepo();
  const source = await readFile(join(pluginRoot, 'profiles/default/core/api.md'), 'utf8');

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.match(cached, /^<!-- Profile: default\/core \(toolkit@\S+\) -->\n/);
  assert.ok(cached.includes(source));
});
