// /toolkit:init's script (SPEC 5.12, ticket 34): the scan facts, one question list for the repo's role with
// defaults (vendor defaults only when the scan finds the vendor), and writing the project Profile without
// overwriting committed files unseen.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugins/toolkit/skills/init/init.mjs', import.meta.url));

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const put = async (repo, files) => {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(repo, path)), { recursive: true });
    await writeFile(join(repo, path), content);
  }
};

const repoWith = async (files, remote) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-init-'));
  git(repo, 'init', '--quiet');
  if (remote) git(repo, 'remote', 'add', 'origin', remote);
  await put(repo, files);
  return repo;
};

const run = (...args) => {
  const result = spawnSync('node', [script, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

const questionsOf = (repo) => Object.fromEntries(run('questions', repo).questions.map((q) => [q.id, q]));

const dotnetRepo = { 'Ordering.slnx': '<Solution />', 'src/Ordering.Api/Ordering.Api.csproj': '<Project />' };

const VENDOR = /Azure|AKS|ACR|Key Vault|Entra|AWS|GCP|Google/;

test('Given_an_empty_dotnet_repo_When_listing_the_questions_Then_every_app_question_is_there_once_with_no_vendor_default', async () => {
  const repo = await repoWith(dotnetRepo);

  const questions = questionsOf(repo);

  for (const id of ['stacks', 'tools.dotnet', 'tools.cross-stack', 'security_tools', 'ci_platform', 'flags', 'environments', 'idp',
    'secret_mechanism', 'registry', 'cluster', 'build_agents', 'telemetry', 'broker']) {
    assert.ok(questions[id], id);
  }
  assert.deepEqual(questions.stacks, { ...questions.stacks, status: 'found', value: ['dotnet'] });
  assert.equal(questions.ci_platform.status, 'ask');
  assert.equal(questions.environments.default, 'local, dev, test, prod');
  assert.equal(questions.broker.default, 'InProcess');
  assert.equal(questions.idp.default, null);
  for (const question of Object.values(questions)) assert.doesNotMatch(JSON.stringify(question.default), VENDOR, question.id);
});

test('Given_a_dotnet_repo_When_listing_tool_questions_Then_the_defaults_are_the_catalogue_recommendations', async () => {
  const repo = await repoWith(dotnetRepo);

  const questions = questionsOf(repo);

  assert.deepEqual(questions['tools.dotnet'].default, [
    'dotnet-analyzers', 'banned-api-analyzers', 'vs-threading-analyzers', 'archunitnet', 'nuget-audit', 'stryker-net',
    'aspnetcore-openapi', 'oasdiff',
  ]);
  assert.deepEqual(questions['tools.cross-stack'].default, ['opengrep', 'gitleaks', 'grype', 'syft', 'renovate', 'oasdiff']);
});

test('Given_a_repo_with_main_bicep_and_an_Azure_DevOps_remote_When_listing_the_questions_Then_Azure_defaults_are_shown', async () => {
  const repo = await repoWith(
    { ...dotnetRepo, 'infra/main.bicep': "targetScope = 'subscription'" },
    'https://dev.azure.com/acme/ordering/_git/ordering',
  );

  const questions = questionsOf(repo);

  assert.deepEqual(questions.ci_platform, { ...questions.ci_platform, status: 'found', value: 'azure-devops' });
  assert.match(questions.secret_mechanism.default, /Key Vault/);
  assert.match(questions.registry.default, /ACR/);
  assert.match(questions.cluster.default, /AKS/);
  assert.match(questions.telemetry.default, /Azure Monitor/);
  assert.equal(questions.subscriptions.default, 'one subscription per environment');
  assert.equal(questions.tags.default, 'system, environment, owner');
});

test('Given_a_GitHub_remote_When_listing_the_questions_Then_the_CI_platform_is_found_not_asked', async () => {
  const repo = await repoWith({ 'go.mod': 'module example.com/ordering\n' }, 'git@github.com:acme/ordering.git');

  const questions = questionsOf(repo);

  assert.equal(questions.ci_platform.value, 'github');
  assert.equal(questions.ci_platform.status, 'found');
  assert.deepEqual(questions.stacks.value, ['go']);
  assert.ok(questions['tools.go']);
});

test('Given_a_kubernetes_repo_When_listing_the_questions_Then_only_the_kubernetes_role_questions_are_asked', async () => {
  const repo = await repoWith({ 'hosts/ordering-api/base/kustomization.yaml': 'resources: []\n' });

  const ids = Object.keys(questionsOf(repo)).sort();

  assert.deepEqual(ids, ['build_agents', 'ci_platform', 'cluster', 'environments', 'secret_mechanism', 'stacks', 'tools.cross-stack', 'tools.kubernetes']);
});

test('Given_a_svelte_frontend_When_listing_the_questions_Then_the_framework_is_found_and_styling_and_CMS_are_asked', async () => {
  const repo = await repoWith({ 'web/package.json': JSON.stringify({ devDependencies: { svelte: '5.0.0' } }) });

  const questions = questionsOf(repo);

  assert.deepEqual(questions.frontend_framework, { ...questions.frontend_framework, status: 'found', value: 'svelte' });
  assert.deepEqual(questions.stacks.value, ['typescript']);
  assert.ok(questions.styling.default);
  assert.equal(questions.cms.default, 'none');
});

const answersFile = async (answers) => {
  const dir = await mkdtemp(join(tmpdir(), 'toolkit-init-answers-'));
  const path = join(dir, 'answers.json');
  await writeFile(path, JSON.stringify({ profile: { name: 'ordering', prefix: 'ORD' }, answers }));
  return path;
};

const dotnetAnswers = {
  stacks: ['dotnet'],
  'tools.dotnet': ['dotnet-analyzers', 'banned-api-analyzers'],
  'tools.cross-stack': ['opengrep', 'gitleaks'],
  ci_platform: 'github',
  environments: 'local, dev, prod',
  idp: null,
};

test('Given_answers_When_writing_Then_the_profile_list_project_Profile_and_toolkit_gitignore_are_created', async () => {
  const repo = await repoWith(dotnetRepo);

  const { changes } = run('write', repo, await answersFile(dotnetAnswers));

  assert.deepEqual(changes.map((c) => [c.path, c.status]).sort(), [
    ['.toolkit/.gitignore', 'create'],
    ['.toolkit/profile/PROFILE.md', 'create'],
    ['.toolkit/profile/profile.json', 'create'],
    ['.toolkit/profile/settings.json', 'create'],
    ['.toolkit/profiles.json', 'create'],
  ]);
  const read = async (path) => readFile(join(repo, path), 'utf8');
  assert.deepEqual(JSON.parse(await read('.toolkit/profiles.json')).profiles, ['default', { path: '.toolkit/profile' }]);
  assert.equal(await read('.toolkit/.gitignore'), 'cache/\n');
  assert.deepEqual(JSON.parse(await read('.toolkit/profile/profile.json')), { name: 'ordering', prefix: 'ORD' });
  const { answers } = JSON.parse(await read('.toolkit/profile/settings.json'));
  assert.deepEqual(answers, { stacks: ['dotnet'], 'tools.dotnet': ['dotnet-analyzers', 'banned-api-analyzers'],
    'tools.cross-stack': ['opengrep', 'gitleaks'], ci_platform: 'github', environments: 'local, dev, prod' });
  assert.match(await read('.toolkit/profile/PROFILE.md'), /\*\*Environments\*\*: local, dev, prod/);
});

test('Given_a_decide_later_answer_When_writing_Then_it_is_not_recorded_so_the_question_stays_open', async () => {
  const repo = await repoWith(dotnetRepo);
  run('write', repo, await answersFile(dotnetAnswers));

  const questions = questionsOf(repo);

  assert.equal(questions.idp.status, 'ask');
  assert.equal(questions.environments.status, 'answered');
  assert.equal(questions.environments.value, 'local, dev, prod');
});

test('Given_an_answered_dotnet_repo_When_Go_is_added_and_init_reruns_Then_only_the_Go_questions_are_new', async () => {
  const repo = await repoWith(dotnetRepo);
  const everything = Object.fromEntries(Object.values(questionsOf(repo)).map((q) => [q.id, q.value ?? q.default ?? 'Entra ID']));
  run('write', repo, await answersFile(everything));
  await put(repo, { 'tools/sync/go.mod': 'module example.com/sync\n' });

  const asked = Object.values(questionsOf(repo)).filter((q) => q.status === 'ask').map((q) => q.id);

  assert.deepEqual(asked, ['tools.go']);
});

test('Given_the_same_answers_When_writing_again_Then_nothing_changes', async () => {
  const repo = await repoWith(dotnetRepo);
  const answers = await answersFile(dotnetAnswers);
  run('write', repo, answers);

  const { changes } = run('write', repo, answers);

  assert.ok(changes.every((c) => c.status === 'unchanged'), JSON.stringify(changes));
});

test('Given_a_committed_profile_list_When_a_dry_run_writes_Then_it_shows_the_diff_and_writes_nothing', async () => {
  const repo = await repoWith({ ...dotnetRepo, '.toolkit/profiles.json': '{ "profiles": ["default"] }\n' });

  const { changes } = run('write', repo, await answersFile(dotnetAnswers), '--dry-run');

  const list = changes.find((c) => c.path === '.toolkit/profiles.json');
  assert.equal(list.status, 'update');
  assert.match(list.diff, /^\+.*"path": "\.toolkit\/profile"/m);
  assert.equal(await readFile(join(repo, '.toolkit/profiles.json'), 'utf8'), '{ "profiles": ["default"] }\n');
  assert.equal(existsSync(join(repo, '.toolkit/profile')), false);
});

test('Given_a_project_Profile_with_its_own_prose_When_answers_are_written_Then_only_the_answers_block_changes', async () => {
  const repo = await repoWith({ ...dotnetRepo, '.toolkit/profile/PROFILE.md': '# Ordering\n\nOverrides DLV-04: dev and prod only.\n' });

  run('write', repo, await answersFile(dotnetAnswers));

  const prose = await readFile(join(repo, '.toolkit/profile/PROFILE.md'), 'utf8');
  assert.match(prose, /^# Ordering\n\nOverrides DLV-04: dev and prod only\.\n/);
  assert.match(prose, /<!-- init:answers[^>]*-->\n## Project answers\n[\s\S]*<!-- \/init:answers -->\n$/);
});

test('Given_the_Advisor_records_the_confirmed_shape_When_writing_Then_the_project_Profile_names_it', async () => {
  const repo = await repoWith(dotnetRepo);

  run('write', repo, await answersFile({ shape: 'modular monolith (catalog, ordering, payment)' }));

  const prose = await readFile(join(repo, '.toolkit/profile/PROFILE.md'), 'utf8');
  assert.match(prose, /^- \*\*System shape\*\*: modular monolith \(catalog, ordering, payment\)$/m);
});

test('Given_oasdiff_already_chosen_When_a_new_stack_lists_its_tool_defaults_Then_oasdiff_is_not_offered_again', async () => {
  const repo = await repoWith(dotnetRepo);
  run('write', repo, await answersFile({ ...dotnetAnswers, 'tools.cross-stack': ['gitleaks', 'oasdiff'] }));
  await put(repo, { 'tools/sync/go.mod': 'module example.com/sync\n' });

  const questions = questionsOf(repo);

  assert.deepEqual(questions['tools.go'].default, ['golangci-lint', 'go-arch-lint', 'govulncheck', 'gremlins']);
});
