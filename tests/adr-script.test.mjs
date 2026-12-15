import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugins/toolkit/skills/adr/adr.mjs', import.meta.url));

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const run = (cwd, ...args) => spawnSync('node', [script, ...args], { cwd, encoding: 'utf8' });

const answer = (cwd, ...args) => {
  const result = run(cwd, ...args);
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

const draft = {
  title: 'Use Polly for retries',
  date: '2026-12-15',
  authors: ['team'],
  tags: ['resilience'],
  covers: ['nuget:Polly*'],
  context: ['Calls to the payment API fail transiently.'],
  decision: ['Polly: the standard resilience library.'],
  consequences: { positive: ['Tested policies'], negative: ['A dependency'] },
  alternatives: [{ name: 'Hand-written retry loop', pros: ['No dependency'], cons: ['Our bugs'], rejected: 'Not worth owning.' }],
};

/** A git repo whose settings cache names the ADR folder; returns its path. */
const repoWithSettings = async (adrPrompt = { enabled: true, folder: 'decisions' }) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-script-'));
  git(repo, 'init', '--quiet', '-b', 'main');
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify({ adr_prompt: adrPrompt }));
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'start');
  return repo;
};

const writeDraft = async (repo) => {
  const path = join(repo, '.toolkit/cache/draft.json');
  await writeFile(path, JSON.stringify(draft));
  return answer(repo, 'write', path);
};

test('Given_a_draft_file_When_running_write_Then_the_ADR_lands_in_the_settings_folder_and_next_moves_on', async () => {
  const repo = await repoWithSettings();

  assert.deepEqual(answer(repo, 'next'), { number: '0001' });
  const written = await writeDraft(repo);

  assert.deepEqual(written, { id: 'ADR-0001', path: 'decisions/0001-use-polly-for-retries.md' });
  assert.match(await readFile(join(repo, written.path), 'utf8'), /^# ADR-0001: Use Polly for retries$/m);
  assert.deepEqual(answer(repo, 'next'), { number: '0002' });
});

test('Given_a_written_ADR_When_asking_current_and_covers_Then_it_is_listed_and_covers_the_family', async () => {
  const repo = await repoWithSettings();
  await writeDraft(repo);

  assert.deepEqual(answer(repo, 'current').adrs, [
    { id: 'ADR-0001', title: 'Use Polly for retries', covers: ['nuget:Polly*'], path: 'decisions/0001-use-polly-for-retries.md' },
  ]);
  assert.deepEqual(answer(repo, 'covers', 'nuget:Polly.Extensions'), { covered: true, by: 'ADR-0001' });
  assert.deepEqual(answer(repo, 'covers', 'nuget:Refit'), { covered: false });
});

test('Given_another_repo_with_ADRs_When_asking_current_with_also_Then_its_ADRs_are_listed_with_absolute_paths', async () => {
  const repo = await repoWithSettings();
  const iac = await repoWithSettings({ enabled: true });
  await mkdir(join(iac, 'docs/adr'), { recursive: true });
  const iacDraft = join(iac, '.toolkit/cache/draft.json');
  await writeFile(iacDraft, JSON.stringify({ ...draft, title: 'Service Bus', covers: ['service:servicebus'] }));
  answer(iac, 'write', iacDraft);

  const { adrs } = answer(repo, 'current', '--also', iac);

  assert.deepEqual(adrs.map((adr) => [adr.id, adr.path]), [['ADR-0001', join(iac, 'docs/adr/0001-service-bus.md')]]);
});

test('Given_a_committed_ADR_edited_When_running_check_Then_the_DEC_02_finding_is_printed', async () => {
  const repo = await repoWithSettings();
  const { path } = await writeDraft(repo);
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'adr');
  await writeFile(join(repo, path), 'rewritten');

  assert.deepEqual(answer(repo, 'check').findings.map((f) => f.principle), ['DEC-02']);
  assert.deepEqual(answer(repo, 'check', 'HEAD~1..HEAD').findings, []);
});

test('Given_skip_commands_When_running_them_Then_the_session_skip_and_the_not_worthy_entry_are_recorded', async () => {
  const repo = await repoWithSettings();

  assert.deepEqual(answer(repo, 'skip', 'once', 'session-1', 'npm:left-pad'), { skipped: ['npm:left-pad'] });
  assert.deepEqual(answer(repo, 'skip', 'not-worthy', 'test helper only', 'npm:a', 'npm:b'), {
    covers: ['npm:a', 'npm:b'],
    reason: 'test helper only',
  });
});

test('Given_an_unknown_command_When_running_the_script_Then_it_prints_the_usage_and_exits_2', async () => {
  const repo = await repoWithSettings();

  const result = run(repo, 'nope');

  assert.equal(result.status, 2);
  assert.match(result.stderr, /usage: adr\.mjs/);
});

test('Given_a_draft_on_stdin_and_dry_run_When_running_write_Then_the_path_and_markdown_are_printed_and_nothing_is_written', async () => {
  const repo = await repoWithSettings();

  const result = spawnSync('node', [script, 'write', '--dry-run', '-'], { cwd: repo, encoding: 'utf8', input: JSON.stringify(draft) });

  assert.equal(result.status, 0, result.stderr);
  const printed = JSON.parse(result.stdout);
  assert.equal(printed.id, 'ADR-0001');
  assert.equal(printed.path, 'decisions/0001-use-polly-for-retries.md');
  assert.match(printed.markdown, /^# ADR-0001: Use Polly for retries$/m);
  assert.deepEqual(answer(repo, 'next'), { number: '0001' });
});

test('Given_a_draft_on_stdin_When_running_write_Then_it_is_written', async () => {
  const repo = await repoWithSettings();

  const result = spawnSync('node', [script, 'write', '-'], { cwd: repo, encoding: 'utf8', input: JSON.stringify(draft) });

  assert.equal(result.status, 0, result.stderr);
  assert.match(await readFile(join(repo, 'decisions/0001-use-polly-for-retries.md'), 'utf8'), /^covers: \[nuget:Polly\*\]$/m);
});
