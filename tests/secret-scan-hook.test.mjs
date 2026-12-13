import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));

const hasGitleaks = spawnSync('gitleaks', ['version']).status === 0;
const needsGitleaks = { skip: !hasGitleaks && 'gitleaks is not installed' };

const settings = { secret_scan: { enabled: true, tool: 'gitleaks', fail_closed: true } };

// Built at runtime so the scanner never finds a token in this file.
const githubToken = ['ghp', '8x9QZb3LkT2mNv7Rw4Yc1Hd6Fj0Ps5Ue2Ka9'].join('_');

const git = (repo, ...args) =>
  execFileSync('git', ['-c', 'user.email=test@example.com', '-c', 'user.name=Test', ...args], {
    cwd: repo,
    encoding: 'utf8',
  });

const repoWith = async (repoSettings = settings) => {
  const repo = await mkdtemp(join(tmpdir(), 'toolkit-secrets-'));
  git(repo, 'init', '-q');
  git(repo, 'commit', '-q', '--allow-empty', '-m', 'init');
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(join(repo, '.toolkit/cache/settings.json'), JSON.stringify(repoSettings));
  return repo;
};

const stage = async (repo, file, content) => {
  await mkdir(join(repo, file, '..'), { recursive: true });
  await writeFile(join(repo, file), content);
  git(repo, 'add', file);
};

const scan = (repo, command) =>
  spawnSync('node', [join(hooks, 'secret-scan.mjs')], {
    input: JSON.stringify({ session_id: 's1', cwd: repo, tool_name: 'Bash', tool_input: { command } }),
    encoding: 'utf8',
  });

const outputOf = (result) => {
  assert.equal(result.status, 0, result.stderr);
  return result.stdout ? JSON.parse(result.stdout) : undefined;
};

test('Given_a_staged_secret_When_committing_Then_the_commit_is_denied_naming_the_file_and_rule', needsGitleaks, async () => {
  const repo = await repoWith();
  await stage(repo, 'src/appsettings.json', `{ "GitHub": { "Token": "${githubToken}" } }`);

  const output = outputOf(scan(repo, 'git commit -m "Add settings"'))?.hookSpecificOutput;

  assert.equal(output?.hookEventName, 'PreToolUse');
  assert.equal(output.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, /src\/appsettings\.json:1 \(github-pat\)/);
  assert.doesNotMatch(output.permissionDecisionReason, new RegExp(githubToken));
});

test('Given_a_staged_secret_When_another_command_runs_Then_the_scan_stays_silent', needsGitleaks, async () => {
  const repo = await repoWith();
  await stage(repo, 'src/appsettings.json', `{ "GitHub": { "Token": "${githubToken}" } }`);

  assert.equal(outputOf(scan(repo, 'git status')), undefined);
});

test('Given_a_secret_in_a_commit_not_yet_pushed_When_pushing_Then_the_push_is_denied_naming_the_commit', needsGitleaks, async () => {
  const remote = await mkdtemp(join(tmpdir(), 'toolkit-secrets-remote-'));
  git(remote, 'init', '-q', '--bare');
  const repo = await repoWith();
  git(repo, 'remote', 'add', 'origin', remote);
  git(repo, 'push', '-q', 'origin', 'HEAD:main');
  await stage(repo, 'src/appsettings.json', `{ "GitHub": { "Token": "${githubToken}" } }`);
  git(repo, 'commit', '-q', '-m', 'Add settings');
  const sha = git(repo, 'rev-parse', '--short=7', 'HEAD').trim();

  const output = outputOf(scan(repo, 'git push origin HEAD:main'))?.hookSpecificOutput;

  assert.equal(output?.permissionDecision, 'deny');
  assert.match(output.permissionDecisionReason, new RegExp(`src/appsettings\\.json:1 \\(github-pat\\) in ${sha}`));
});

const missingScanner = { ...settings.secret_scan, tool: 'gitleaks-not-installed' };

test('Given_a_missing_scanner_that_fails_closed_When_committing_Then_the_user_is_asked_with_an_install_hint', async () => {
  const repo = await repoWith({ secret_scan: missingScanner });
  await stage(repo, 'src/appsettings.json', '{}');

  const output = outputOf(scan(repo, 'git commit -m "Add settings"'))?.hookSpecificOutput;

  assert.equal(output?.permissionDecision, 'ask');
  assert.match(output.permissionDecisionReason, /gitleaks-not-installed is not installed/);
  assert.match(output.permissionDecisionReason, /gitleaks 8\.30\.1: download it from https:\/\/github\.com\/gitleaks\/gitleaks\/releases\/tag\/v8\.30\.1/);
});

test('Given_a_missing_scanner_that_fails_open_When_committing_Then_the_commit_passes_with_a_warning', async () => {
  const repo = await repoWith({ secret_scan: { ...missingScanner, fail_closed: false } });
  await stage(repo, 'src/appsettings.json', '{}');

  const output = outputOf(scan(repo, 'git commit -m "Add settings"'));

  assert.equal(output?.hookSpecificOutput, undefined);
  assert.match(output.systemMessage, /gitleaks-not-installed is not installed, so nothing was scanned for secrets/);
});

test('Given_a_scanner_that_fails_When_committing_Then_the_user_is_asked_with_its_error', async () => {
  const bin = await mkdtemp(join(tmpdir(), 'toolkit-secrets-bin-'));
  const brokenScanner = join(bin, 'gitleaks');
  await writeFile(brokenScanner, '#!/bin/sh\necho "failed to load config .gitleaks.toml" >&2\nexit 126\n', { mode: 0o755 });
  const repo = await repoWith({ secret_scan: { ...settings.secret_scan, tool: brokenScanner } });
  await stage(repo, 'src/appsettings.json', '{}');

  const output = outputOf(scan(repo, 'git commit -m "Add settings"'))?.hookSpecificOutput;

  assert.equal(output?.permissionDecision, 'ask');
  assert.match(output.permissionDecisionReason, /failed to load config \.gitleaks\.toml/);
});

test('Given_the_toolkit_plugin_When_reading_its_hooks_Then_the_secret_scan_runs_before_Bash', async () => {
  const { hooks: registered } = JSON.parse(await readFile(join(hooks, 'hooks.json'), 'utf8'));

  assert.deepEqual(
    registered.PreToolUse.find((registration) => registration.matcher === 'Bash')?.hooks[1],
    { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/secret-scan.mjs"' },
  );
});

const quietCases = {
  without_a_settings_cache: {},
  with_the_scan_switched_off: { secret_scan: { ...settings.secret_scan, enabled: false } },
};

for (const [situation, repoSettings] of Object.entries(quietCases)) {
  test(`Given_a_repo_${situation}_When_a_secret_is_committed_Then_the_scan_stays_silent`, async () => {
    const repo = await repoWith(repoSettings);
    await stage(repo, 'src/appsettings.json', `{ "GitHub": { "Token": "${githubToken}" } }`);

    const result = scan(repo, 'git commit -m "Add settings"');

    assert.equal(result.status, 0, result.stderr);
    assert.equal(result.stdout, '');
  });
}

test('Given_only_clean_changes_staged_When_committing_Then_the_scan_stays_silent', needsGitleaks, async () => {
  const repo = await repoWith();
  await stage(repo, 'src/appsettings.json', '{ "GitHub": { "TokenSecretName": "github-token" } }');

  assert.equal(outputOf(scan(repo, 'git commit -m "Add settings"')), undefined);
});
