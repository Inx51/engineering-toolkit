// /toolkit:init's build pipeline (SPEC 5.12 step 3, DLV-04, DLV-05): generated for the answered CI platform from
// the chosen tools' catalogue entries. Each release binary is installed from its pinned asset and checked against
// its sha256; GitHub actions are pinned by commit SHA; nothing is left as a placeholder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugins/toolkit/skills/init/init.mjs', import.meta.url));
const hasPyYaml = spawnSync('python3', ['-c', 'import yaml']).status === 0;

const put = async (repo, files) => {
  for (const [path, content] of Object.entries(files)) {
    await mkdir(dirname(join(repo, path)), { recursive: true });
    await writeFile(join(repo, path), content);
  }
};

const run = (...args) => {
  const result = spawnSync('node', [script, ...args], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

const answered = async (files, answers) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-pipeline-'));
  execFileSync('git', ['init', '--quiet'], { cwd: repo });
  await put(repo, files);
  const path = join(await mkdtemp(join(tmpdir(), 'toolkit-pipeline-answers-')), 'answers.json');
  await writeFile(path, JSON.stringify({ profile: { name: 'ordering', prefix: 'ORD' }, answers }));
  run('write', repo, path);
  return repo;
};

/** The pipeline file parsed as YAML (by PyYAML; skipped where it is missing). */
const parsed = (file) =>
  JSON.parse(execFileSync('python3', ['-c', 'import json,sys,yaml; print(json.dumps(yaml.safe_load(open(sys.argv[1]))))', file], { encoding: 'utf8' }));

const bashSyntaxOk = (scriptText) => spawnSync('bash', ['-n'], { input: scriptText }).status === 0;

const dotnet = { 'Ordering.slnx': '<Solution />', 'src/Ordering.Api/Ordering.Api.csproj': '<Project />', 'global.json': '{}' };

const dotnetAnswers = (ci_platform) => ({
  stacks: ['dotnet'],
  ci_platform,
  'tools.dotnet': ['dotnet-analyzers', 'banned-api-analyzers', 'nuget-audit', 'stryker-net', 'aspnetcore-openapi', 'oasdiff'],
  'tools.cross-stack': ['opengrep', 'gitleaks', 'grype', 'syft', 'renovate', 'oasdiff'],
});

test('Given_a_dotnet_repo_on_GitHub_When_the_pipeline_is_written_Then_it_builds_tests_and_scans_with_pinned_tools', { skip: !hasPyYaml && 'PyYAML missing' }, async () => {
  const repo = await answered(dotnet, dotnetAnswers('github'));

  const { changes } = run('pipeline', repo);

  assert.deepEqual(changes.map((c) => [c.path, c.status]), [['.github/workflows/build.yml', 'create']]);
  const file = join(repo, '.github/workflows/build.yml');
  const workflow = parsed(file);
  const steps = workflow.jobs.build.steps;
  const runs = steps.map((step) => step.run ?? '').join('\n');
  assert.match(steps[0].uses, /^actions\/checkout@[0-9a-f]{40}$/);
  assert.equal(steps[0].with['fetch-depth'], 0);
  assert.ok(steps.every((step) => !step.uses || /@[0-9a-f]{40}$/.test(step.uses)), 'actions pinned by SHA');
  assert.match(runs, /gitleaks_8\.30\.1_linux_x64\.tar\.gz/);
  assert.match(runs, /551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb .*\n.*sha256sum -c/);
  for (const command of ['dotnet restore', 'dotnet build --no-restore -warnaserror', 'dotnet test --no-build',
    'gitleaks git --redact --log-opts="$BASE..HEAD"', 'dotnet tool install --global dotnet-stryker --version 5.2.0']) {
    assert.ok(runs.includes(command), command);
  }
  assert.doesNotMatch(runs, /renovate/);
  assert.doesNotMatch(runs, /\{[a-z-]+\}/);
  assert.doesNotMatch(runs, /docker build|syft|grype/, 'no Dockerfile, so no image steps');
  for (const step of steps.filter((s) => s.run)) assert.ok(bashSyntaxOk(step.run), step.name);
  const commands = runs.split('\n').filter((line) => line && !line.startsWith('#') && line !== 'set -euo pipefail');
  assert.deepEqual(commands.filter((line, i) => commands.indexOf(line) !== i), [], 'each command runs once');
  assert.doesNotMatch(runs, /^dotnet build -warnaserror$/m, 'the analyzers run in the stack build');
});

test('Given_a_dotnet_repo_on_Azure_DevOps_When_the_pipeline_is_written_Then_it_is_azure_pipelines_yml_with_script_steps', { skip: !hasPyYaml && 'PyYAML missing' }, async () => {
  const repo = await answered(dotnet, dotnetAnswers('azure-devops'));

  run('pipeline', repo);

  const pipeline = parsed(join(repo, 'azure-pipelines.yml'));
  assert.deepEqual(pipeline.trigger.branches.include, ['main']);
  assert.equal(pipeline.pool.vmImage, 'ubuntu-latest');
  assert.equal(pipeline.steps[0].checkout, 'self');
  assert.equal(pipeline.steps[0].fetchDepth, 0);
  const scripts = pipeline.steps.map((step) => step.script ?? '').join('\n');
  assert.match(scripts, /##vso\[task\.prependpath\]/);
  assert.match(scripts, /##vso\[task\.setvariable variable=BASE\]/);
  assert.match(scripts, /dotnet build --no-restore -warnaserror/);
  for (const step of pipeline.steps.filter((s) => s.script)) assert.ok(bashSyntaxOk(step.script), step.displayName);
});

test('Given_a_Dockerfile_When_the_pipeline_is_written_Then_the_image_is_built_then_given_an_SBOM_then_scanned', async () => {
  const repo = await answered({ ...dotnet, 'src/Ordering.Api/Dockerfile': 'FROM scratch\n' }, dotnetAnswers('github'));

  run('pipeline', repo);

  const text = await readFile(join(repo, '.github/workflows/build.yml'), 'utf8');
  const build = text.indexOf('docker build');
  const sbom = text.indexOf('syft "$IMAGE"');
  const scan = text.indexOf('grype sbom:sbom.spdx.json --fail-on high');
  assert.ok(build > 0 && build < sbom && sbom < scan, `${build} < ${sbom} < ${scan}`);
  assert.match(text, /-f src\/Ordering\.Api\/Dockerfile/);
});

test('Given_a_kubernetes_repo_When_the_pipeline_is_written_Then_overlays_are_rendered_before_they_are_checked', async () => {
  const repo = await answered({ 'hosts/api/overlays/dev/kustomization.yaml': 'resources: []\n' }, {
    stacks: ['kubernetes'],
    ci_platform: 'github',
    'tools.kubernetes': ['kube-linter', 'conftest', 'kustomize', 'kubeconform'],
    'tools.cross-stack': ['gitleaks'],
  });

  run('pipeline', repo);

  const text = await readFile(join(repo, '.github/workflows/build.yml'), 'utf8');
  const render = text.indexOf('kustomize build');
  for (const check of ['kube-linter lint rendered/', 'conftest test --policy policy rendered/', 'kubeconform -strict -summary rendered/']) {
    assert.ok(render > 0 && render < text.indexOf(check), check);
  }
});

test('Given_a_committed_pipeline_When_a_dry_run_writes_Then_the_diff_is_shown_and_nothing_is_written', async () => {
  const repo = await answered({ ...dotnet, '.github/workflows/build.yml': 'on: push\n' }, dotnetAnswers('github'));

  const { changes } = run('pipeline', repo, '--dry-run');

  assert.equal(changes[0].status, 'update');
  assert.match(changes[0].diff, /^-on: push$/m);
  assert.equal(await readFile(join(repo, '.github/workflows/build.yml'), 'utf8'), 'on: push\n');
});

test('Given_no_CI_platform_answer_When_the_pipeline_is_asked_for_Then_it_says_what_is_missing_and_writes_nothing', async () => {
  const repo = await answered(dotnet, { stacks: ['dotnet'], ci_platform: null });

  const answer = run('pipeline', repo);

  assert.match(answer.error, /ci_platform/);
  assert.equal(existsSync(join(repo, '.github')), false);
  assert.equal(existsSync(join(repo, 'azure-pipelines.yml')), false);
});

test('Given_the_GitHub_actions_the_pipeline_uses_When_reading_them_Then_each_is_pinned_by_a_commit_SHA_with_its_version', async () => {
  const { github } = JSON.parse(await readFile(new URL('../plugins/toolkit/catalogue/ci-actions.json', import.meta.url), 'utf8'));

  for (const [name, action] of Object.entries(github)) {
    assert.match(action.uses, /^actions\/[a-z-]+@[0-9a-f]{40}$/, name);
    assert.match(action.version, /^v\d+\.\d+\.\d+$/, name);
  }
});
