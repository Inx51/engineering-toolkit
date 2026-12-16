import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { loadProfiles } from '../plugins/toolkit/hooks/lib/profile-loader.mjs';

const pluginRoot = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
const allEnabled = () => true;

const newRepo = async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-repo-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
  return repo;
};

const listedProfiles = (index) =>
  index
    .split('Read in this order:\n\n')[1]
    .split('\n\n')[0]
    .split('\n')
    .map((line) => line.split(' ')[1]);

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

const writeProjectProfile = async (repo, files, defaults = ['default/core']) => {
  const dir = join(repo, '.toolkit/profile');
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, 'profile.json'), JSON.stringify({ name: 'mailer', prefix: 'MLR' }));
  for (const [path, content] of Object.entries(files)) {
    await mkdir(join(dir, path, '..'), { recursive: true });
    await writeFile(join(dir, path), content);
  }
  await writeFile(
    join(repo, '.toolkit/profiles.json'),
    JSON.stringify({ profiles: [...defaults, { path: '.toolkit/profile' }] }),
  );
  execFileSync('git', ['add', '.'], { cwd: repo });
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '--quiet', '-m', 'profile'], { cwd: repo });
};

test('Given_a_project_Profile_with_the_same_area_When_loading_Then_its_part_follows_the_Default_part', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'core/api.md': 'Overrides API-01: RPC only.\n' });
  const sha = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  const projectHeader = `<!-- Profile: mailer (repo@${sha}) -->\n`;
  assert.ok(cached.startsWith('<!-- Profile: default/core'));
  assert.ok(cached.endsWith(`${projectHeader}Overrides API-01: RPC only.\n`));
});

test('Given_a_stack_wide_file_in_a_project_Profile_When_loading_Then_it_follows_the_Default_PROFILE_md_in_general_md', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'dotnet.md': 'Overrides NET-01: .NET 11.\n' }, ['default/dotnet']);
  const stackWide = await readFile(join(pluginRoot, 'profiles/default/dotnet/PROFILE.md'), 'utf8');

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/dotnet/general.md'), 'utf8');
  assert.ok(cached.startsWith(`<!-- Profile: default/dotnet (toolkit@local) -->\n${stackWide}`));
  assert.match(cached, /<!-- Profile: mailer \(repo@\w+\) -->\nOverrides NET-01: \.NET 11\.\n$/);
});

test('Given_a_stack_without_areas_When_loading_Then_it_is_cached_whole_in_one_stack_file', async () => {
  const repo = await newRepo();
  const goDir = join(pluginRoot, 'profiles/default/go');
  const stackWide = await readFile(join(goDir, 'PROFILE.md'), 'utf8');
  const principles = await readFile(join(goDir, 'principles.md'), 'utf8');

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/go.md'), 'utf8');
  assert.equal(cached, `<!-- Profile: default/go (toolkit@local) -->\n${stackWide}\n${principles}`);
  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/go')), { code: 'ENOENT' });
});

test('Given_a_project_file_for_a_stack_without_areas_When_loading_Then_it_follows_the_Default_stack_file', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'kubernetes.md': 'Overrides K8S-01: one namespace.\n' }, ['default/kubernetes']);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/kubernetes.md'), 'utf8');
  assert.ok(cached.startsWith('<!-- Profile: default/kubernetes (toolkit@local) -->\n'));
  assert.match(cached, /<!-- Profile: mailer \(repo@\w+\) -->\nOverrides K8S-01: one namespace\.\n$/);
  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/kubernetes')), { code: 'ENOENT' });
});

test('Given_a_project_Profile_with_prose_without_a_stack_When_loading_Then_it_is_cached_in_project_md', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'PROFILE.md': 'Environments: dev, prod.\n' });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/project.md'), 'utf8');
  assert.match(cached, /^<!-- Profile: mailer \(repo@\w+\) -->\nEnvironments: dev, prod\.\n$/);
});

test('Given_a_project_Profile_with_a_learning_log_When_loading_Then_the_log_is_not_cached', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'learning-log.md': '2026-12-02: why NET-04.\n' });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/learning-log')), { code: 'ENOENT' });
});

test('Given_READMEs_in_a_Profile_and_its_stack_folder_When_loading_Then_they_are_not_cached_or_indexed', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, {
    'README.md': '# The mailer Profile\n\nWhat this Profile is for.\n',
    'dotnet/README.md': '# The mailer .NET part\n',
    'dotnet/web.md': '### MLR-01 Mail endpoints are internal\nTier: Rule\n',
  }, ['default/core', 'default/dotnet']);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/README')), { code: 'ENOENT' });
  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/dotnet/README.md')), { code: 'ENOENT' });
  assert.ok(!index.includes('README'));
});

test('Given_a_cache_from_an_earlier_run_When_loading_Then_files_no_Profile_produces_are_gone', async () => {
  const repo = await newRepo();
  await mkdir(join(repo, '.toolkit/cache/profile/removed'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/profile/removed/area.md'), 'from a Profile no longer listed\n');

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  await assert.rejects(stat(join(repo, '.toolkit/cache/profile/removed')), { code: 'ENOENT' });
});

test('Given_settings_in_several_Profiles_When_loading_Then_they_merge_per_key_and_later_arrays_replace', async () => {
  const repo = await newRepo();
  const projectSettings = { tdd_gate: { enabled: false, never_blocked_globs: { core: ['docs/**'] } } };
  await writeProjectProfile(repo, { 'settings.json': JSON.stringify(projectSettings) }, ['default/core', 'default/dotnet']);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const settings = JSON.parse(await readFile(join(repo, '.toolkit/cache/settings.json'), 'utf8'));
  assert.equal(settings.tdd_gate.enabled, false);
  assert.equal(settings.tdd_gate.refactor_marker, 'tdd:refactor');
  assert.deepEqual(settings.tdd_gate.never_blocked_globs.core, ['docs/**']);
  assert.ok(settings.tdd_gate.never_blocked_globs.dotnet.includes('**/*.csproj'));
  assert.deepEqual(settings.tdd_gate.test_commands, { dotnet: ['dotnet test'] });
  assert.equal(settings.mutation_gate.threshold, 80);
});

test('Given_settings_with_comments_When_loading_Then_no_comment_key_reaches_the_merged_settings', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const settings = await readFile(join(repo, '.toolkit/cache/settings.json'), 'utf8');
  assert.ok(!settings.includes('$comment'));
  assert.equal(JSON.parse(settings).mutation_gate.threshold, 80);
});

test('Given_a_project_Profile_retiring_DEC_01_When_loading_Then_the_ADR_prompt_is_off_and_otherwise_on', async () => {
  const retiring = await newRepo();
  await writeProjectProfile(retiring, { 'PROFILE.md': '# Project\n\nRetires DEC-01: a spike repo, thrown away in May.\n' }, ['default/core']);
  const keeping = await newRepo();

  await loadProfiles({ cwd: retiring, pluginRoot, isPluginEnabled: allEnabled });
  await loadProfiles({ cwd: keeping, pluginRoot, isPluginEnabled: allEnabled });

  const settingsOf = async (repo) => JSON.parse(await readFile(join(repo, '.toolkit/cache/settings.json'), 'utf8'));
  assert.equal((await settingsOf(retiring)).adr_prompt.enabled, false);
  assert.equal((await settingsOf(keeping)).adr_prompt.enabled, true);
  assert.equal((await settingsOf(keeping)).adr_prompt.folder, 'docs/adr');
});

const indexBlockOf = (index, file) => {
  const start = index.indexOf(`\n${file}\n`);
  if (start === -1) return [];
  return index.slice(start + file.length + 2).split('\n\n')[0].split('\n');
};

test('Given_principles_in_several_Profiles_When_loading_Then_the_index_lists_each_file_with_its_principle_IDs_and_titles', async () => {
  const repo = await newRepo();
  await writeProjectProfile(repo, { 'core/api.md': '### MLR-01 Mail only via the Bus\n\nTier: Rule\n' });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  const apiBlock = indexBlockOf(index, 'core/api.md');
  assert.equal(apiBlock[0], '- API-01 REST-style or RPC-style, asked per feature');
  assert.equal(apiBlock.at(-1), '- MLR-01 Mail only via the Bus');
});

test('Given_an_index_with_titles_over_10000_chars_When_loading_Then_it_lists_IDs_only_per_file', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.ok(index.length <= 10000, `index is ${index.length} chars`);
  assert.match(index, /^core\/api\.md: API-01, API-02, /m);
  assert.ok(!index.includes('REST-style or RPC-style'));
  assert.deepEqual(listedProfiles(index).length, 6);
});

test('Given_an_index_with_IDs_only_still_over_10000_chars_When_loading_Then_it_lists_the_files_only', async () => {
  const repo = await newRepo();
  const many = Array.from({ length: 1500 }, (_, n) => `### MLR-${n + 1} Rule ${n + 1}\n`).join('');
  await writeProjectProfile(repo, { 'core/mail.md': many });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.ok(index.length <= 10000, `index is ${index.length} chars`);
  assert.match(index, /^core\/mail\.md$/m);
  assert.ok(!index.includes('MLR-1'));
});

const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' }).trim();

const newSharedProfileRepo = async (apiText) => {
  const source = await mkdtemp(join(tmpdir(), 'toolkit-shared-'));
  git(source, 'init', '--quiet');
  await mkdir(join(source, 'acme/core'), { recursive: true });
  await writeFile(join(source, 'acme/profile.json'), JSON.stringify({ name: 'acme', prefix: 'ACME' }));
  await writeFile(join(source, 'acme/core/api.md'), apiText);
  git(source, 'add', '.');
  git(source, 'commit', '--quiet', '-m', 'v1');
  git(source, 'tag', 'v1');
  return { source, url: pathToFileURL(source).href };
};

const listing = async (repo, profiles) => {
  await mkdir(join(repo, '.toolkit'), { recursive: true });
  await writeFile(join(repo, '.toolkit/profiles.json'), JSON.stringify({ profiles }));
};

test('Given_a_git_entry_with_ref_and_path_When_loading_first_Then_the_Profile_is_fetched_at_that_ref', async () => {
  const repo = await newRepo();
  const { source, url } = await newSharedProfileRepo('Overrides API-01: RPC only.\n');
  const v1 = git(source, 'rev-parse', '--short', 'v1');
  await writeFile(join(source, 'acme/core/api.md'), 'after v1\n');
  git(source, 'commit', '--quiet', '-am', 'after v1');
  await listing(repo, ['default/core', { git: url, ref: 'v1', path: 'acme' }]);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.ok(cached.endsWith(`<!-- Profile: acme (${url}@${v1}) -->\nOverrides API-01: RPC only.\n`));
  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core', 'acme']);
});

test('Given_a_fetched_git_Profile_whose_ref_has_not_moved_When_loading_again_Then_the_same_copy_is_used', async () => {
  const repo = await newRepo();
  const { url } = await newSharedProfileRepo('Overrides API-01: RPC only.\n');
  await listing(repo, ['default/core', { git: url, ref: 'v1', path: 'acme' }]);
  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.ok(cached.endsWith('Overrides API-01: RPC only.\n'));
});

test('Given_a_fetched_git_Profile_whose_branch_moved_When_loading_again_Then_the_new_commit_is_used', async () => {
  const repo = await newRepo();
  const { source, url } = await newSharedProfileRepo('first\n');
  git(source, 'branch', 'release');
  await listing(repo, [{ git: url, ref: 'release', path: 'acme' }]);
  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });
  git(source, 'checkout', '--quiet', 'release');
  await writeFile(join(source, 'acme/core/api.md'), 'second\n');
  git(source, 'commit', '--quiet', '-am', 'second');
  const moved = git(source, 'rev-parse', '--short', 'HEAD');

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.equal(cached, `<!-- Profile: acme (${url}@${moved}) -->\nsecond\n`);
});

test('Given_a_fetched_git_Profile_that_is_unreachable_When_loading_again_Then_the_last_copy_is_used_with_a_warning', async () => {
  const repo = await newRepo();
  const { source, url } = await newSharedProfileRepo('Overrides API-01: RPC only.\n');
  await listing(repo, [{ git: url, ref: 'v1', path: 'acme' }]);
  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });
  await rename(source, `${source}-gone`);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.ok(cached.endsWith('Overrides API-01: RPC only.\n'));
  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.equal(index.split('\n').filter((line) => line.startsWith('Warning:') && line.includes(url)).length, 1);
});

test('Given_an_unreachable_git_Profile_never_fetched_When_loading_Then_it_is_skipped_with_a_warning_and_the_rest_loads', async () => {
  const repo = await newRepo();
  const url = pathToFileURL(join(tmpdir(), 'toolkit-no-such-profile-repo')).href;
  await listing(repo, ['default/core', { git: url, ref: 'v1', path: 'acme' }]);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core']);
  assert.match(index, new RegExp(`^Warning: Profile ${url} unreachable.*skipped`, 'm'));
});

test('Given_a_git_entry_with_a_missing_ref_When_loading_twice_Then_it_is_skipped_both_times', async () => {
  const repo = await newRepo();
  const { url } = await newSharedProfileRepo('default branch content\n');
  await listing(repo, ['default/core', { git: url, ref: 'v9', path: 'acme' }]);
  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core']);
  assert.match(index, /^Warning: Profile .* skipped/m);
});

test('Given_git_entries_whose_url_or_ref_start_with_a_dash_When_loading_Then_git_never_runs_them_and_they_are_skipped', async () => {
  const repo = await newRepo();
  const marker = join(repo, 'pwned');
  const { url } = await newSharedProfileRepo('content\n');
  await listing(repo, [
    'default/core',
    { git: `--upload-pack=touch ${marker}`, path: 'acme' },
    { git: url, ref: '--orphan=x', path: 'acme' },
  ]);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  await assert.rejects(stat(marker), { code: 'ENOENT' });
  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core']);
  assert.equal(index.split('\n').filter((line) => /^Warning: .*must not start with "-"/.test(line)).length, 2);
});

test('Given_entries_whose_path_leaves_their_repo_When_loading_Then_they_are_skipped_with_a_warning', async () => {
  const repo = await newRepo();
  const outside = join(repo, '..', `${basename(repo)}-outside`);
  await mkdir(join(outside, 'core'), { recursive: true });
  await writeFile(join(outside, 'profile.json'), JSON.stringify({ name: 'outside', prefix: 'OUT' }));
  await writeFile(join(outside, 'core/api.md'), '### OUT-01 Should never load\n');
  const { url } = await newSharedProfileRepo('content\n');
  await listing(repo, [
    'default/core',
    { path: `../${basename(outside)}` },
    { git: url, path: `../../../${basename(outside)}` },
  ]);

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  const index = await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8');
  assert.deepEqual(listedProfiles(index), ['default/core']);
  assert.ok(!index.includes('OUT-01'));
  assert.equal(index.split('\n').filter((line) => /^Warning: .*outside its repo/.test(line)).length, 2);
});

test('Given_a_folder_holding_several_repos_When_loading_Then_each_repo_gets_its_own_cache_and_the_injected_text_names_each_list', async () => {
  const root = await mkdtemp(join(tmpdir(), 'toolkit-workspace-'));
  for (const name of ['api', 'web']) {
    await mkdir(join(root, name));
    git(join(root, name), 'init', '--quiet');
  }
  await listing(join(root, 'web'), ['default/frontend']);

  const injected = await loadProfiles({ cwd: root, pluginRoot, isPluginEnabled: allEnabled });

  assert.equal(listedProfiles(await readFile(join(root, 'api/.toolkit/cache/profile/index.md'), 'utf8')).length, 6);
  assert.deepEqual(listedProfiles(await readFile(join(root, 'web/.toolkit/cache/profile/index.md'), 'utf8')), ['default/frontend']);
  assert.match(injected, /^## Repo: api$/m);
  assert.match(injected, /^## Repo: web\n[\s\S]*- default\/frontend$/m);
  await assert.rejects(stat(join(root, '.toolkit')), { code: 'ENOENT' });
});

test('Given_a_session_in_a_subfolder_of_a_repo_When_loading_Then_the_repo_root_gets_the_cache', async () => {
  const repo = await newRepo();
  await mkdir(join(repo, 'src/api'), { recursive: true });

  const injected = await loadProfiles({ cwd: join(repo, 'src/api'), pluginRoot, isPluginEnabled: allEnabled });

  assert.equal(listedProfiles(await readFile(join(repo, '.toolkit/cache/profile/index.md'), 'utf8')).length, 6);
  assert.equal(listedProfiles(injected).length, 6);
  await assert.rejects(stat(join(repo, 'src/api/.toolkit')), { code: 'ENOENT' });
});

test('Given_a_repo_that_never_ran_init_When_loading_Then_git_status_shows_nothing_from_the_cache', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled });

  assert.equal(git(repo, 'status', '--porcelain', '--untracked-files=all'), '');
});

test('Given_the_installed_toolkit_commit_When_loading_Then_Default_parts_are_headed_with_it', async () => {
  const repo = await newRepo();

  await loadProfiles({ cwd: repo, pluginRoot, isPluginEnabled: allEnabled, toolkitVersion: '49dd158' });

  const cached = await readFile(join(repo, '.toolkit/cache/profile/core/api.md'), 'utf8');
  assert.match(cached, /^<!-- Profile: default\/core \(toolkit@49dd158\) -->\n/);
});
