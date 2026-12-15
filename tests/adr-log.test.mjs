import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { recordNotWorthy, sessionSkips, skipOnce } from '../plugins/toolkit/hooks/lib/adr-skips.mjs';
import { checkAdrs, coveringAdr, currentAdrs, nextNumber, writeAdr } from '../plugins/toolkit/hooks/lib/adr-log.mjs';

const adrText = ({ number, title = 'A decision', covers, supersedes } = {}) => [
  '---',
  'date: 2026-12-15',
  'authors: [team]',
  'tags: [data]',
  ...(supersedes ? [`supersedes: [${supersedes.join(', ')}]`] : []),
  ...(covers ? [`covers: [${covers.join(', ')}]`] : []),
  '---',
  `# ADR-${number}: ${title}`,
  '',
  '## Context',
  '- why now',
  '## Decision',
  '- chosen',
  '## Consequences',
  '### Positive',
  '- good',
  '### Negative',
  '- bad',
  '## Alternatives Considered',
  '### Other',
  '- pro: x',
  '- con: y',
  '- rejected: z',
  '',
].join('\n');

/** A repo folder with the given ADRs in docs/adr; returns the repo path. */
const repoWithAdrs = async (adrs) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));
  await mkdir(join(repo, 'docs/adr'), { recursive: true });
  for (const adr of adrs) await writeFile(join(repo, 'docs/adr', `${adr.number}-${adr.slug ?? 'decision'}.md`), adrText(adr));
  return repo;
};

test('Given_no_ADR_folder_When_asking_for_the_next_number_Then_it_is_0001', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));

  assert.equal(await nextNumber(repo), '0001');
});

test('Given_ADRs_with_a_gap_When_asking_for_the_next_number_Then_it_is_the_highest_plus_one', async () => {
  const repo = await repoWithAdrs([{ number: '0001' }, { number: '0007' }]);

  assert.equal(await nextNumber(repo), '0008');
});

test('Given_a_project_Profile_naming_another_folder_When_asking_for_the_next_number_Then_that_folder_is_read', async () => {
  const repo = await repoWithAdrs([]);
  await mkdir(join(repo, 'decisions'));
  await writeFile(join(repo, 'decisions/0003-x.md'), adrText({ number: '0003' }));

  assert.equal(await nextNumber(repo, { folder: 'decisions' }), '0004');
});

test('Given_an_ADR_superseded_by_a_later_one_When_listing_the_current_set_Then_only_the_later_one_is_in_force', async () => {
  const repo = await repoWithAdrs([
    { number: '0001', title: 'Use Cosmos', covers: ['nuget:Microsoft.Azure.Cosmos'] },
    { number: '0002', title: 'Use Polly', covers: ['nuget:Polly*'] },
    { number: '0003', title: 'Use Postgres', covers: ['nuget:Npgsql*'], supersedes: ['ADR-0001'] },
  ]);

  const current = await currentAdrs(repo);

  assert.deepEqual(current.map((adr) => [adr.id, adr.title, adr.covers]), [
    ['ADR-0002', 'Use Polly', ['nuget:Polly*']],
    ['ADR-0003', 'Use Postgres', ['nuget:Npgsql*']],
  ]);
  assert.equal(current[1].path, join(repo, 'docs/adr/0003-decision.md'));
});

test('Given_the_systems_IaC_repo_with_its_own_ADRs_When_listing_the_current_set_Then_they_are_included', async () => {
  const repo = await repoWithAdrs([{ number: '0001', covers: ['nuget:Polly*'] }]);
  const iac = await repoWithAdrs([{ number: '0004', covers: ['service:servicebus'] }]);

  const current = await currentAdrs(repo, { also: [{ repo: iac }] });

  assert.deepEqual(current.map((adr) => adr.covers[0]), ['nuget:Polly*', 'service:servicebus']);
});

test('Given_family_and_exact_covers_When_asking_what_covers_a_package_Then_the_family_matches_by_prefix_and_the_exact_entry_only_itself', () => {
  const adrs = [
    { id: 'ADR-0002', covers: ['nuget:Npgsql*'] },
    { id: 'ADR-0003', covers: ['image:mcr.microsoft.com/dotnet/aspnet', 'npm:@tanstack/*'] },
  ];

  assert.equal(coveringAdr(adrs, 'nuget:Npgsql.EntityFrameworkCore.PostgreSQL')?.id, 'ADR-0002');
  assert.equal(coveringAdr(adrs, 'npm:@tanstack/query')?.id, 'ADR-0003');
  assert.equal(coveringAdr(adrs, 'image:mcr.microsoft.com/dotnet/aspnet')?.id, 'ADR-0003');
  assert.equal(coveringAdr(adrs, 'image:mcr.microsoft.com/dotnet/sdk'), undefined);
  assert.equal(coveringAdr(adrs, 'npm:Npgsql'), undefined);
});

const draft = {
  title: 'Use Postgres for orders',
  date: '2026-12-15',
  authors: ['Mattias'],
  tags: ['data'],
  supersedes: ['ADR-0001'],
  covers: ['nuget:Npgsql*'],
  context: ['Orders need relational queries.'],
  decision: ['Postgres via Npgsql: cheaper and joins.'],
  consequences: { positive: ['Joins'], negative: ['We run a database'] },
  alternatives: [{ name: 'Cosmos DB', pros: ['Managed'], cons: ['No joins'], rejected: 'Queries need joins.' }],
  references: ['ADR-0001'],
};

test('Given_a_draft_When_writing_it_Then_it_gets_the_next_number_a_slug_and_the_format', async () => {
  const repo = await repoWithAdrs([{ number: '0001' }]);

  const { id, path } = await writeAdr(repo, draft);

  assert.equal(id, 'ADR-0002');
  assert.equal(path, join(repo, 'docs/adr/0002-use-postgres-for-orders.md'));
  assert.equal(await readFile(path, 'utf8'), [
    '---',
    'date: 2026-12-15',
    'authors: [Mattias]',
    'tags: [data]',
    'supersedes: [ADR-0001]',
    'covers: [nuget:Npgsql*]',
    '---',
    '# ADR-0002: Use Postgres for orders',
    '',
    '## Context',
    '',
    '- Orders need relational queries.',
    '',
    '## Decision',
    '',
    '- Postgres via Npgsql: cheaper and joins.',
    '',
    '## Consequences',
    '',
    '### Positive',
    '',
    '- Joins',
    '',
    '### Negative',
    '',
    '- We run a database',
    '',
    '## Alternatives Considered',
    '',
    '### Cosmos DB',
    '',
    '- Pro: Managed',
    '- Con: No joins',
    '- Rejected: Queries need joins.',
    '',
    '## References',
    '',
    '- ADR-0001',
    '',
  ].join('\n'));
});

test('Given_no_ADR_folder_and_a_pattern_only_draft_When_writing_it_Then_the_folder_is_created_and_empty_lists_are_left_out', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));
  const { supersedes, covers, references, ...patternOnly } = draft;

  const { path } = await writeAdr(repo, { ...patternOnly, title: 'Event sourcing for Billing!' }, { folder: 'decisions' });

  const text = await readFile(path, 'utf8');
  assert.equal(path, join(repo, 'decisions/0001-event-sourcing-for-billing.md'));
  assert.doesNotMatch(text, /supersedes|covers|## References|## Implementation Notes/);
});

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

/** The ADRs committed in a fresh repo; returns the repo path. */
const committedRepo = async (adrs) => {
  const repo = await repoWithAdrs(adrs);
  git(repo, 'init', '--quiet', '-b', 'main');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', 'adrs');
  return repo;
};

test('Given_committed_ADRs_edited_and_deleted_in_the_working_tree_When_checking_Then_each_is_a_DEC_02_finding', async () => {
  const repo = await committedRepo([{ number: '0001' }, { number: '0002' }]);
  await writeFile(join(repo, 'docs/adr/0001-decision.md'), adrText({ number: '0001', title: 'Changed' }));
  await rm(join(repo, 'docs/adr/0002-decision.md'));

  const { findings } = await checkAdrs(repo);

  assert.deepEqual(findings.map((f) => [f.principle, f.path, f.problem]), [
    ['DEC-02', 'docs/adr/0001-decision.md', 'edited: ADRs are append-only; write a new one that supersedes it'],
    ['DEC-02', 'docs/adr/0002-decision.md', 'deleted: ADRs are append-only; write a new one that supersedes it'],
  ]);
});

test('Given_a_new_ADR_in_the_working_tree_When_checking_Then_it_is_not_an_edit_and_a_complete_one_has_no_finding', async () => {
  const repo = await committedRepo([{ number: '0001' }]);
  await writeAdr(repo, draft);

  assert.deepEqual((await checkAdrs(repo)).findings, []);
});

test('Given_a_range_adding_an_ADR_with_format_gaps_When_checking_Then_each_gap_is_a_DEC_03_finding', async () => {
  const repo = await committedRepo([]);
  const base = git(repo, 'rev-parse', 'HEAD');
  await writeFile(join(repo, 'docs/adr/0001-bad.md'), [
    '---', 'date: 2026-12-15', 'status: accepted', '---', '# ADR-0002: Bad', '',
    '## Context', '- x', '## Alternatives Considered', '### Other', '- Pro: x', '',
  ].join('\n'));
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'bad adr');

  const { findings } = await checkAdrs(repo, { range: `${base}..HEAD` });

  assert.deepEqual(findings.map((f) => f.problem), [
    'heading ADR-0002 does not match the file number 0001',
    'front matter has no authors',
    'front matter has no tags',
    'front matter has status, which the format leaves out',
    'no ## Decision section',
    'no ## Consequences section',
    'no ### Positive section',
    'no ### Negative section',
    'alternative Other has no Con',
  ]);
  assert.ok(findings.every((f) => f.principle === 'DEC-03' && f.path === 'docs/adr/0001-bad.md'));
});

test('Given_two_skips_in_a_session_When_reading_that_sessions_skips_Then_both_are_there_and_another_session_has_none', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));

  await skipOnce(repo, 'session-1', ['nuget:Polly*']);
  await skipOnce(repo, 'session-1', ['npm:left-pad', 'nuget:Polly*']);

  assert.deepEqual(await sessionSkips(repo, 'session-1'), ['nuget:Polly*', 'npm:left-pad']);
  assert.deepEqual(await sessionSkips(repo, 'session-2'), []);
  assert.ok(JSON.parse(await readFile(join(repo, '.toolkit/cache/adr/session-1.json'), 'utf8')));
});

test('Given_a_session_id_with_a_path_in_it_When_skipping_Then_it_is_refused', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));

  await assert.rejects(skipOnce(repo, '../escape', ['npm:x']), /session id/);
});

test('Given_a_repo_without_a_project_Profile_When_recording_not_worthy_Then_it_is_created_listed_and_in_the_settings_cache', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify({ adr_prompt: { enabled: true, folder: 'docs/adr' } }));

  await recordNotWorthy(repo, ['nuget:Humanizer*'], 'display text only');

  const entry = { covers: ['nuget:Humanizer*'], reason: 'display text only' };
  const profileSettings = JSON.parse(await readFile(join(repo, '.toolkit/profile/settings.json'), 'utf8'));
  const cached = JSON.parse(await readFile(join(repo, '.toolkit/cache/settings.json'), 'utf8'));
  assert.deepEqual(profileSettings.adr_prompt.not_worthy, [entry]);
  assert.deepEqual(cached.adr_prompt, { enabled: true, folder: 'docs/adr', not_worthy: [entry] });
  assert.deepEqual(JSON.parse(await readFile(join(repo, '.toolkit/profiles.json'), 'utf8')).profiles, ['default', { path: '.toolkit/profile' }]);
});

test('Given_a_project_Profile_with_other_settings_When_recording_not_worthy_twice_Then_both_are_appended_and_the_rest_kept', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));
  await mkdir(join(repo, '.toolkit/profile'), { recursive: true });
  await writeFile(join(repo, '.toolkit/profiles.json'), JSON.stringify({ profiles: ['default', { path: '.toolkit/profile' }] }));
  await writeFile(join(repo, '.toolkit/profile/settings.json'), JSON.stringify({ tdd_gate: { enabled: false } }));

  await recordNotWorthy(repo, ['npm:a'], 'one');
  await recordNotWorthy(repo, ['npm:b'], 'two');

  const settings = JSON.parse(await readFile(join(repo, '.toolkit/profile/settings.json'), 'utf8'));
  assert.deepEqual(settings.tdd_gate, { enabled: false });
  assert.deepEqual(settings.adr_prompt.not_worthy.map((e) => e.reason), ['one', 'two']);
});

test('Given_no_reason_When_recording_not_worthy_Then_it_is_refused', async () => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-adr-'));

  await assert.rejects(recordNotWorthy(repo, ['npm:a'], ' '), /reason/);
});

test('Given_a_single_ref_and_a_new_ADR_completed_in_the_working_tree_When_checking_Then_the_working_tree_text_is_checked', async () => {
  const repo = await committedRepo([]);
  await writeFile(join(repo, 'docs/adr/0001-x.md'), '# ADR-0001: Unfinished\n');
  git(repo, 'add', '.');
  git(repo, 'commit', '--quiet', '-m', 'unfinished adr');
  await rm(join(repo, 'docs/adr/0001-x.md'));
  await writeFile(join(repo, 'docs/adr/0001-x.md'), adrText({ number: '0001' }));

  const { findings } = await checkAdrs(repo, { range: 'HEAD~1' });

  assert.deepEqual(findings, []);
});

test('Given_a_single_ref_and_an_untracked_ADR_with_gaps_When_checking_Then_it_is_checked', async () => {
  const repo = await committedRepo([]);
  await writeFile(join(repo, 'docs/adr/0001-x.md'), '# ADR-0001: Unfinished\n');

  const { findings } = await checkAdrs(repo, { range: 'HEAD' });

  assert.ok(findings.some((f) => f.path === 'docs/adr/0001-x.md' && f.principle === 'DEC-03'));
});

test('Given_NuGet_ids_in_another_case_When_asking_what_covers_them_Then_they_match_and_other_ecosystems_stay_case_sensitive', () => {
  const adrs = [{ id: 'ADR-0001', covers: ['nuget:Npgsql*', 'nuget:Polly', 'npm:react'] }];

  assert.equal(coveringAdr(adrs, 'nuget:npgsql.entityframeworkcore')?.id, 'ADR-0001');
  assert.equal(coveringAdr(adrs, 'nuget:POLLY')?.id, 'ADR-0001');
  assert.equal(coveringAdr(adrs, 'npm:React'), undefined);
});
