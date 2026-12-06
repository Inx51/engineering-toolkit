import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const git = (cwd, ...args) =>
  execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const commit = (repo, message) => {
  git(repo, 'commit', '--quiet', '--allow-empty', '-m', message);
  return git(repo, 'rev-parse', 'HEAD');
};

/** A repo whose review state is `state`, reviewed at its first commit, then `more` commits. */
const repoWith = async (state, more) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-push-'));
  git(repo, 'init', '--quiet', '-b', 'main');
  const reviewed = commit(repo, 'reviewed');
  for (let n = 0; n < more; n += 1) commit(repo, `after ${n}`);
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/review.json'), JSON.stringify({ ...state, reviewed }));
  return { repo, reviewed };
};

const push = (cwd, command = 'git push origin main') =>
  spawnSync('node', [join(hooks, 'push-reminder.mjs')], {
    input: JSON.stringify({ session_id: 's1', hook_event_name: 'PreToolUse', cwd, tool_name: 'Bash', tool_input: { command } }),
    encoding: 'utf8',
  });

const outputOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : undefined;
};

test('Given_the_reminder_on_and_three_commits_since_the_review_When_pushing_Then_the_user_is_told_and_the_push_goes_through', async () => {
  const { repo, reviewed } = await repoWith({ reminder: true }, 3);

  const output = outputOf(push(repo));

  assert.equal(output.systemMessage, `Push reminder: 3 commits not reviewed since ${reviewed.slice(0, 7)} (/toolkit:review).`);
  assert.equal(output.hookSpecificOutput?.permissionDecision, undefined);
});

test('Given_the_reminder_off_or_never_chosen_When_pushing_Then_the_hook_is_silent', async () => {
  for (const state of [{ reminder: false }, {}]) {
    const { repo } = await repoWith(state, 3);

    assert.equal(outputOf(push(repo)), undefined);
  }
});

test('Given_the_reminder_on_and_nothing_new_since_the_review_When_pushing_Then_the_hook_is_silent', async () => {
  const { repo } = await repoWith({ reminder: true }, 0);

  assert.equal(outputOf(push(repo)), undefined);
});

test('Given_a_root_session_When_pushing_after_cd_into_a_repo_Then_that_repo_is_checked', async () => {
  const root = await mkdtemp(join(tmpdir(), 'toolkit-push-root-'));
  const { repo } = await repoWith({ reminder: true }, 2);
  const name = 'ordering';
  execFileSync('mv', [repo, join(root, name)]);

  const output = outputOf(push(root, `cd ${name} && git push`));

  assert.match(output.systemMessage, /^Push reminder: 2 commits not reviewed/);
});

test('Given_any_other_command_When_it_runs_Then_the_hook_is_silent', async () => {
  const { repo } = await repoWith({ reminder: true }, 3);

  assert.equal(outputOf(push(repo, 'git status')), undefined);
});

test('Given_hooks_json_When_read_Then_the_push_reminder_runs_on_Bash_before_the_tool', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  const commands = registered.PreToolUse.filter((entry) => entry.matcher === 'Bash').flatMap((entry) => entry.hooks.map((hook) => hook.command));
  assert.ok(commands.some((command) => command.includes('push-reminder.mjs')));
});
