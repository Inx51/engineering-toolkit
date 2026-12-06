import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../plugins/toolkit/skills/review/review.mjs', import.meta.url));

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const commitFile = async (repo, file, content) => {
  await writeFile(join(repo, file), content);
  git(repo, 'add', file);
  git(repo, 'commit', '--quiet', '-m', `change ${file}`);
  return git(repo, 'rev-parse', 'HEAD');
};

/** A repo on main with two commits pushed to a bare remote; returns { repo, pushed }. */
const pushedRepo = async () => {
  const remote = await mkdtemp(join(tmpdir(), 'toolkit-review-remote-'));
  git(remote, 'init', '--quiet', '--bare');
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-review-'));
  git(repo, 'init', '--quiet', '-b', 'main');
  await commitFile(repo, 'a.txt', 'a');
  const pushed = await commitFile(repo, 'b.txt', 'b');
  git(repo, 'remote', 'add', 'origin', remote);
  git(repo, 'push', '--quiet', '-u', 'origin', 'main');
  return { repo, pushed };
};

const run = (cwd, ...args) => {
  const result = spawnSync('node', [script, ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
};

test('Given_main_with_unpushed_commits_and_uncommitted_changes_When_asking_for_the_target_Then_it_is_upstream_to_the_working_tree', async () => {
  const { repo, pushed } = await pushedRepo();
  await commitFile(repo, 'c.txt', 'c');
  await writeFile(join(repo, 'a.txt'), 'changed');

  const target = run(repo, 'target');

  assert.equal(target.base, pushed);
  assert.equal(target.uncommitted, true);
  assert.equal(target.diff, `git diff ${pushed}`);
});

test('Given_main_with_nothing_unpushed_When_asking_for_the_target_Then_it_is_the_last_commit', async () => {
  const { repo, pushed } = await pushedRepo();

  const target = run(repo, 'target');

  assert.equal(target.base, git(repo, 'rev-parse', `${pushed}~1`));
  assert.equal(target.uncommitted, false);
  assert.equal(target.diff, `git diff ${target.base} HEAD`);
});

test('Given_a_branch_When_asking_for_the_target_Then_it_is_everything_since_its_merge_base_with_main', async () => {
  const { repo, pushed } = await pushedRepo();
  git(repo, 'switch', '--quiet', '-c', 'feature');
  await commitFile(repo, 'c.txt', 'c');
  await commitFile(repo, 'd.txt', 'd');

  assert.equal(run(repo, 'target').base, pushed);
});

test('Given_a_ref_argument_When_asking_for_the_target_Then_it_overrides_the_default', async () => {
  const { repo } = await pushedRepo();
  const first = git(repo, 'rev-parse', 'HEAD~1');

  assert.equal(run(repo, 'target', first).base, first);
});

test('Given_a_path_argument_When_asking_for_the_target_Then_the_files_are_reviewed_as_they_are', async () => {
  const { repo } = await pushedRepo();

  const target = run(repo, 'target', 'b.txt');

  assert.deepEqual(target.paths, ['b.txt']);
  assert.equal(target.base, undefined);
});

test('Given_no_reminder_choice_yet_When_asking_for_the_target_Then_the_reminder_is_ask', async () => {
  const { repo } = await pushedRepo();

  assert.equal(run(repo, 'target').reminder, 'ask');
});

test('Given_a_reminder_choice_and_a_finished_review_When_asking_again_Then_both_are_kept', async () => {
  const { repo } = await pushedRepo();

  run(repo, 'reminder', 'on');
  run(repo, 'done');

  const state = JSON.parse(await readFile(join(repo, '.toolkit/cache/review.json'), 'utf8'));
  assert.deepEqual(state, { reminder: true, reviewed: git(repo, 'rev-parse', 'HEAD') });
  assert.equal(run(repo, 'target').reminder, 'on');
});
