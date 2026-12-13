// /toolkit:learn-from-diff and /toolkit:create-profile (SPEC 5.10, 5.11): the scripted parts. Which changed files
// are worth learning from, which listed Profiles can be edited, the next free ID, the learning log a run resumes
// from, and creating a shared Profile and listing it before the project Profile.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const skills = fileURLToPath(new URL('../plugins/toolkit/skills/', import.meta.url));
const learn = join(skills, 'learn-from-diff/learn.mjs');
const create = join(skills, 'create-profile/create-profile.mjs');

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const put = async (dir, files) => {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true });
    await writeFile(join(dir, path), content);
  }
};

const repoWith = async (files = {}) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-profile-edit-'));
  git(repo, 'init', '-q', '-b', 'main');
  await put(repo, { 'README.md': '# repo\n', ...files });
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'init');
  return repo;
};

const commitAll = async (repo, files, message) => {
  await put(repo, files);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', message);
  return git(repo, 'rev-parse', '--short', 'HEAD');
};

const run = (script, ...args) => {
  const result = spawnSync('node', [script, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

// ---- learn-from-diff

test('Given_a_commit_When_listing_its_changes_Then_lock_generated_and_formatting_only_files_are_skipped_with_reasons', async () => {
  const repo = await repoWith({ 'src/OrderService.cs': 'class OrderService\n{\n    void Get() { }\n}\n' });
  await commitAll(repo, {
    'src/OrderService.cs': 'class OrderService\n{\n    void FindPendingOrders() { }\n}\n',
    'src/Billing.cs': 'class Billing   {   }\n',
    'package-lock.json': '{ "lockfileVersion": 3 }\n',
    'src/Migrations/20261213_Init.cs': 'class Init { }\n',
    'src/Api.g.cs': '// generated\n',
  }, 'Rename to intent names');
  await commitAll(repo, { 'src/Billing.cs': 'class Billing { }\n' }, 'Format');

  const { range, kept, skipped } = run(learn, 'changes', repo, 'HEAD~1');

  assert.match(range, /^[0-9a-f]{7,}\.\.[0-9a-f]{7,}$/);
  assert.deepEqual(kept.map((f) => f.path).sort(), ['src/Billing.cs', 'src/OrderService.cs']);
  assert.deepEqual(Object.fromEntries(skipped.map((f) => [f.path, f.reason])), {
    'package-lock.json': 'lock file',
    'src/Migrations/20261213_Init.cs': 'generated',
    'src/Api.g.cs': 'generated',
  });
});

test('Given_a_formatting_only_commit_When_listing_its_changes_Then_nothing_is_kept', async () => {
  const repo = await repoWith({ 'src/Billing.cs': 'class Billing   {   }\n' });
  await commitAll(repo, { 'src/Billing.cs': 'class Billing { }\n' }, 'Format');

  const { kept, skipped } = run(learn, 'changes', repo);

  assert.deepEqual(kept, []);
  assert.deepEqual(skipped, [{ path: 'src/Billing.cs', reason: 'formatting only' }]);
});

test('Given_a_profile_list_When_listing_targets_Then_each_Profile_says_whether_it_can_be_edited_most_specific_last', async () => {
  const shared = await repoWith({ 'profile.json': '{ "name": "acme", "prefix": "ACME" }\n' });
  const repo = await repoWith({
    '.toolkit/profiles.json': JSON.stringify({ profiles: ['default', { git: 'https://example.com/acme/profiles.git' }, { path: '.toolkit/profile' }] }),
    '.toolkit/profile/profile.json': '{ "name": "ordering", "prefix": "ORD" }\n',
  });

  const { targets } = run(learn, 'targets', repo, '--clone', `https://example.com/acme/profiles.git=${shared}`);

  assert.deepEqual(targets.map((t) => [t.name, t.kind, t.editable]), [
    ['default', 'default', false],
    ['acme', 'git', true],
    ['ordering', 'path', true],
  ]);
  assert.match(targets[0].reason, /default_profile_clone/);
  assert.equal(targets[1].dir, shared);
  assert.equal(targets[2].prefix, 'ORD');
});

test('Given_the_toolkit_clone_When_listing_targets_Then_the_default_Profile_is_editable_in_it', async () => {
  const clone = await repoWith({ 'plugins/toolkit/profiles/default/group.json': '{ "profiles": [] }\n' });
  const repo = await repoWith();

  const { targets } = run(learn, 'targets', repo, '--default-clone', clone);

  assert.deepEqual(targets, [{ name: 'default', kind: 'default', editable: true, dir: join(clone, 'plugins/toolkit/profiles/default') }]);
});

test('Given_a_git_Profile_without_a_local_clone_When_listing_targets_Then_it_is_not_editable_and_says_why', async () => {
  const repo = await repoWith({ '.toolkit/profiles.json': JSON.stringify({ profiles: [{ git: 'https://example.com/acme/profiles.git', ref: 'v3' }] }) });

  const { targets } = run(learn, 'targets', repo);

  assert.equal(targets[0].editable, false);
  assert.match(targets[0].reason, /local clone/);
});

test('Given_a_Profile_with_principles_When_asking_the_next_ID_Then_it_follows_the_highest_one', async () => {
  const profile = await repoWith({
    'PROFILE.md': '### ORD-01 One\n',
    'dotnet/web.md': '### ORD-07 Seven\n### ORD-03 Three\nOverrides NET-62: x\n',
  });

  assert.deepEqual(run(learn, 'next-id', profile, 'ORD'), { id: 'ORD-08' });
  assert.deepEqual(run(learn, 'next-id', profile, 'ACME-K8S'), { id: 'ACME-K8S-01' });
});

test('Given_answered_themes_When_reading_the_log_for_the_range_Then_a_new_run_resumes_after_them', async () => {
  const profile = await repoWith();
  const entry = async (theme, outcome) => {
    const path = join(await mkdtemp(join(tmpdir(), 'toolkit-log-')), 'entry.json');
    await writeFile(path, JSON.stringify({ range: 'abc1234..def5678', theme, outcome, answer: 'Because repositories speak the domain.' }));
    return path;
  };

  run(learn, 'log-add', profile, await entry('Intent-named repository methods', 'amend PAT-04'));
  run(learn, 'log-add', profile, await entry('Guard clauses', 'one-off'));
  const { entries } = run(learn, 'log', profile, 'abc1234..def5678');
  const other = run(learn, 'log', profile, '1111111..2222222');

  assert.deepEqual(entries.map((e) => [e.theme, e.outcome]), [['Intent-named repository methods', 'amend PAT-04'], ['Guard clauses', 'one-off']]);
  assert.deepEqual(other.entries, []);
  assert.match(await readFile(join(profile, 'learning-log.md'), 'utf8'), /^# Learning log\n[\s\S]*## abc1234\.\.def5678: Guard clauses\n/);
});

// ---- create-profile

test('Given_a_free_prefix_When_creating_a_Profile_Then_profile_json_PROFILE_md_and_an_empty_settings_json_are_written', async () => {
  const repo = await repoWith();
  const dir = join(await mkdtemp(join(tmpdir(), 'toolkit-new-profile-')), 'acme');

  const { changes } = run(create, 'create', dir, 'acme', 'ACME', '--repo', repo);

  assert.deepEqual(changes.map((c) => c.path).sort(), ['PROFILE.md', 'profile.json', 'settings.json']);
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'profile.json'), 'utf8')), { name: 'acme', prefix: 'ACME' });
  assert.deepEqual(JSON.parse(await readFile(join(dir, 'settings.json'), 'utf8')), {});
  assert.match(await readFile(join(dir, 'PROFILE.md'), 'utf8'), /^# acme\n/);
});

test('Given_a_dry_run_When_creating_a_Profile_Then_its_files_are_shown_and_nothing_is_written', async () => {
  const dir = join(await mkdtemp(join(tmpdir(), 'toolkit-new-profile-')), 'acme');

  const { changes } = run(create, 'create', dir, 'acme', 'ACME', '--dry-run');

  assert.deepEqual(changes.map((c) => [c.path, c.status]), [['profile.json', 'create'], ['PROFILE.md', 'create'], ['settings.json', 'create']]);
  assert.equal(existsSync(dir), false);
});

test('Given_a_prefix_a_listed_Profile_or_the_Default_Profiles_use_When_creating_Then_it_asks_for_another', async () => {
  const repo = await repoWith({
    '.toolkit/profiles.json': JSON.stringify({ profiles: ['default', { path: '.toolkit/profile' }] }),
    '.toolkit/profile/profile.json': '{ "name": "ordering", "prefix": "ORD" }\n',
  });
  const parent = await mkdtemp(join(tmpdir(), 'toolkit-new-profile-'));

  const listed = run(create, 'create', join(parent, 'a'), 'acme', 'ORD', '--repo', repo);
  const builtIn = run(create, 'create', join(parent, 'b'), 'acme', 'mod', '--repo', repo);

  assert.match(listed.error, /ORD.*ordering/);
  assert.match(builtIn.error, /MOD.*default/);
  assert.equal(existsSync(join(parent, 'a')), false);
});

test('Given_a_list_with_a_project_Profile_When_adding_a_shared_Profile_Then_it_goes_after_default_and_before_the_project_Profile', async () => {
  const repo = await repoWith({ '.toolkit/profiles.json': `${JSON.stringify({ profiles: ['default', { path: '.toolkit/profile' }] }, null, 2)}\n` });
  const entry = JSON.stringify({ git: 'https://example.com/acme/profiles.git', ref: 'v1' });

  const dry = run(create, 'add', repo, entry, '--dry-run');
  const { changes } = run(create, 'add', repo, entry);

  assert.equal(dry.changes[0].status, 'update');
  assert.match(dry.changes[0].diff, /^\+.*"git": "https:\/\/example\.com\/acme\/profiles\.git"/m);
  assert.equal(changes[0].status, 'update');
  assert.deepEqual(JSON.parse(await readFile(join(repo, '.toolkit/profiles.json'), 'utf8')).profiles, [
    'default', { git: 'https://example.com/acme/profiles.git', ref: 'v1' }, { path: '.toolkit/profile' },
  ]);
});

test('Given_a_list_without_a_project_Profile_When_adding_Then_the_shared_Profile_goes_last_and_twice_changes_nothing', async () => {
  const repo = await repoWith();
  const entry = JSON.stringify({ git: 'https://example.com/acme/profiles.git' });

  run(create, 'add', repo, entry);
  const again = run(create, 'add', repo, entry);

  assert.deepEqual(JSON.parse(await readFile(join(repo, '.toolkit/profiles.json'), 'utf8')).profiles, ['default', { git: 'https://example.com/acme/profiles.git' }]);
  assert.equal(again.changes[0].status, 'unchanged');
});

test('Given_system_wide_answers_When_recording_them_in_a_shared_Profile_Then_its_settings_and_prose_hold_them', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'toolkit-shared-'));
  run(create, 'create', dir, 'acme', 'ACME');
  const answers = join(await mkdtemp(join(tmpdir(), 'toolkit-answers-')), 'answers.json');
  await writeFile(answers, JSON.stringify({ environments: 'dev, prod', ci_platform: 'azure-devops', idp: null }));

  run(create, 'answers', dir, answers);

  assert.deepEqual(JSON.parse(await readFile(join(dir, 'settings.json'), 'utf8')).answers, { environments: 'dev, prod', ci_platform: 'azure-devops' });
  assert.match(await readFile(join(dir, 'PROFILE.md'), 'utf8'), /^- \*\*Environments\*\*: dev, prod$/m);
});

test('Given_the_system_wide_questions_When_listing_them_Then_only_system_scope_questions_come_with_their_defaults', async () => {
  const repo = await repoWith({ 'infra/main.bicep': '' });

  const { questions } = run(create, 'questions', repo);

  assert.ok(questions.length > 0);
  assert.ok(questions.every((q) => q.scope === 'system'), JSON.stringify(questions.map((q) => q.id)));
  assert.ok(questions.some((q) => q.id === 'environments' && q.default === 'local, dev, test, prod'));
});
