// The Bicep templates (`bicepconfig.json`, `ps-rule.yaml`, the subscription, resource-group and resource
// manifests) checked with the real tools, OFFLINE ONLY: `bicep lint` / `bicep build` with the standalone Bicep
// CLI and PSRule for Azure expanding the Bicep locally. Nothing here may reach Azure (user rule, 2026-12-12):
// the tools run with a PATH that has no Windows folders and a failing stub `az` first, so no real `az` is in
// reach (CI runners ship one), and PSRule is told to use the standalone Bicep CLI. Needs bicep, pwsh, PSRule and PSRule.Rules.Azure; skipped without them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templates = fileURLToPath(new URL('../plugins/toolkit-infra/skills/scaffold/templates/bicep/', import.meta.url));

// A stub `az` first on PATH: the real one (Windows, or preinstalled on CI runners) can never run from here.
const stubDir = mkdtempSync(join(tmpdir(), 'toolkit-no-az-'));
writeFileSync(join(stubDir, 'az'), '#!/bin/sh\necho "az is blocked in these tests: they must stay offline" >&2\nexit 97\n', { mode: 0o755 });

const env = {
  ...process.env,
  PATH: [stubDir, ...process.env.PATH.split(':').filter((folder) => !folder.startsWith('/mnt/'))].join(':'),
  // No telemetry from the Bicep CLI.
  BICEP_TRACING_ENABLED: 'false',
};
const run = (cwd, tool, ...args) => spawnSync(tool, args, { cwd, encoding: 'utf8', env, timeout: 300_000 });

assert.equal(run(tmpdir(), 'bash', '-c', 'command -v az').stdout.trim(), join(stubDir, 'az'), 'only the stub az may be reachable from these tests');

const has = (tool, ...args) => run(tmpdir(), tool, ...args).status === 0;
const psRuleInstalled = () =>
  run(tmpdir(), 'pwsh', '-NoProfile', '-Command', 'if (-not (Get-Module -ListAvailable PSRule.Rules.Azure)) { exit 1 }').status === 0;
const skip = has('bicep', '--version') && has('pwsh', '-NoProfile', '-Command', 'exit 0') && psRuleInstalled()
  ? false
  : 'bicep, pwsh or PSRule.Rules.Azure is not installed';

const placeholders = { '{system}': 'shop', '{env}': 'dev', '{location}': 'swedencentral', '{owner}': 'team-orders', '{host}': 'orders-api', '{component}': 'orders' };

const fill = (content) => Object.entries(placeholders).reduce((text, [key, value]) => text.replaceAll(key, value), content);

// Template → place in a Bicep repo (BCP-01: folders named like the resources).
const layout = {
  'subscription/manifest.bicep': 'shop-dev/manifest.bicep',
  'resource-group/manifest.bicep': 'shop-dev/shop-dev-rg/manifest.bicep',
  'resources/key-vault/manifest.bicep': 'shop-dev/shop-dev-rg/shop-dev-orders-kv/manifest.bicep',
  'resources/storage-account/manifest.bicep': 'shop-dev/shop-dev-rg/shopdevordersst/manifest.bicep',
};

const keyVault = layout['resources/key-vault/manifest.bicep'];
const storage = layout['resources/storage-account/manifest.bicep'];
const subscription = layout['subscription/manifest.bicep'];
const manifests = Object.values(layout);

// changes: path → new content or a function of the old content.
const repo = (changes = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'toolkit-bicep-'));
  cpSync(join(templates, 'bicepconfig.json'), join(root, 'bicepconfig.json'));
  cpSync(join(templates, '.ps-rule'), join(root, '.ps-rule'), { recursive: true });
  writeFileSync(join(root, 'ps-rule.yaml'), fill(readFileSync(join(templates, 'ps-rule.yaml'), 'utf8')));
  for (const [template, target] of Object.entries(layout)) {
    mkdirSync(dirname(join(root, target)), { recursive: true });
    writeFileSync(join(root, target), fill(readFileSync(join(templates, template), 'utf8')));
  }
  for (const [path, change] of Object.entries(changes)) {
    const content = typeof change === 'function' ? change(readFileSync(join(root, path), 'utf8')) : change;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};

const output = (result) => `${result.stdout}\n${result.stderr}`;

const lint = (root, path) => run(root, 'bicep', 'lint', path);

// The recipe's check: every failing rule fails the run, whatever its level (PSRule 2.9 has no option to break
// on Warning-level rules such as Azure.KeyVault.RBAC, and Assert-PSRule passes them). Returns every result.
const psRuleResults = (root) => {
  const result = run(root, 'pwsh', '-NoProfile', '-NonInteractive', '-Command',
    "Import-Module PSRule.Rules.Azure; Invoke-PSRule -InputPath . -Option ps-rule.yaml -Format File -Outcome Pass,Fail,Error -WarningAction SilentlyContinue | Select-Object RuleName,TargetName,@{n='Outcome';e={\"$($_.Outcome)\"}} | ConvertTo-Json -Depth 3");
  assert.equal(result.status, 0, output(result));
  return [JSON.parse(result.stdout || '[]')].flat();
};

const failures = (results) => results.filter((result) => result.Outcome !== 'Pass');

// The CI command exactly as the ps-rule.yaml comment ships it.
const ciCommand = readFileSync(join(templates, 'ps-rule.yaml'), 'utf8').match(/^# {3}(\$failed = .*)$/m)[1];
const runCiCommand = (root) => run(root, 'pwsh', '-NoProfile', '-NonInteractive', '-Command', ciCommand);

test('Given_the_shipped_ci_command_When_the_templates_are_clean_Then_it_passes_and_when_a_warning_level_rule_fails_Then_it_fails', { skip, timeout: 600_000 }, () => {
  const clean = runCiCommand(repo());
  const rbacOff = runCiCommand(repo({ [keyVault]: (content) => content.replace('enableRbacAuthorization: true', 'enableRbacAuthorization: false') }));

  assert.equal(clean.status, 0, output(clean));
  assert.equal(rbacOff.status, 1, output(rbacOff));
  assert.match(output(rbacOff), /Azure\.KeyVault\.RBAC/);
});

test('Given_the_templates_When_every_manifest_is_linted_and_built_Then_all_pass', { skip }, () => {
  const root = repo();

  for (const path of manifests) {
    for (const result of [lint(root, path), run(root, 'bicep', 'build', '--stdout', path)]) {
      assert.equal(result.status, 0, `${path}: ${output(result)}`);
    }
    assert.doesNotMatch(lint(root, path).stdout + lint(root, path).stderr, /Warning/, `${path} has linter warnings`);
  }
});

test('Given_the_templates_When_psrule_for_azure_expands_and_checks_them_offline_Then_all_pass', { skip, timeout: 600_000 }, () => {
  const root = repo();

  const results = psRuleResults(root);

  assert.deepEqual(failures(results), []);
  for (const rule of ['Azure.KeyVault.RBAC', 'Azure.Storage.LocalAuth', 'Azure.Group.Naming', 'Toolkit.Azure.PrivateByDefault']) {
    assert.ok(results.some((result) => result.RuleName === rule), `PSRule did not run ${rule}`);
  }
});

const lintViolations = {
  'a secure parameter with a default (BCP-11)': [
    (content) => `@secure()\nparam adminPassword string = 'changeme'\n\n${content}\noutput passwordLength int = length(adminPassword)\n`,
    'secure-parameter-default',
  ],
  'a secret parameter without @secure (BCP-11)': [
    (content) => `param adminPassword string\n\n${content}\noutput passwordLength int = length(adminPassword)\n`,
    'secure-secrets-in-params',
  ],
  'a hard-coded environment URL (BCP-41)': [
    (content) => `${content}\noutput portal string = 'https://management.azure.com/'\n`,
    'no-hardcoded-env-urls',
  ],
  'a secret in an output (BCP-41)': [
    (content) => `${content}\noutput key string = storageAccount.listKeys().keys[0].value\n`,
    'outputs-should-not-contain-secrets',
  ],
};

for (const [situation, [change, rule]] of Object.entries(lintViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_linted_Then_bicep_lint_fails`, { skip }, () => {
    const root = repo({ [storage]: change });

    const result = lint(root, storage);

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(rule));
  });
}

const psRuleViolations = {
  'a Key Vault firewall open to all (BCP-31)': [{ [keyVault]: (content) => content.replace("defaultAction: 'Deny'", "defaultAction: 'Allow'") }, 'Azure.KeyVault.Firewall'],
  'public network access on the Key Vault (BCP-31)': [{ [keyVault]: (content) => content.replace("publicNetworkAccess: 'Disabled'", "publicNetworkAccess: 'Enabled'") }, 'Toolkit.Azure.PrivateByDefault'],
  'access policies instead of RBAC (BCP-30)': [{ [keyVault]: (content) => content.replace('enableRbacAuthorization: true', 'enableRbacAuthorization: false') }, 'Azure.KeyVault.RBAC'],
  'shared key access on storage (BCP-30)': [{ [storage]: (content) => content.replace('allowSharedKeyAccess: false', 'allowSharedKeyAccess: true') }, 'Azure.Storage.LocalAuth'],
  'a resource group named off the convention (BCP-20)': [{ [subscription]: (content) => content.replace("name: 'shop-dev-rg'", "name: 'rg-shop'") }, 'Azure.Group.Naming'],
  'a storage account named off the convention (BCP-20)': [{ [storage]: (content) => content.replace("name: 'shopdevordersst'", "name: 'ordersstorage'") }, 'Azure.Storage.Naming'],
  'a resource without the required tags (BCP-21)': [{ [keyVault]: (content) => content.replace(/ {2}tags: \{[^}]*\}\n/, '') }, 'Azure.Resource.RequiredTags'],
};

for (const [situation, [changes, rule]] of Object.entries(psRuleViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_psrule_checks_offline_Then_it_fails`, { skip, timeout: 600_000 }, () => {
    const root = repo(changes);

    const failed = failures(psRuleResults(root)).map((result) => result.RuleName);

    assert.ok(failed.includes(rule), `expected ${rule} to fail; failed: ${failed.join(', ') || 'none'}`);
  });
}

test('Given_public_access_opted_out_with_a_reason_When_psrule_checks_offline_Then_it_passes', { skip, timeout: 600_000 }, () => {
  const root = repo({
    [storage]: (content) => content.replace("publicNetworkAccess: 'Disabled'", "publicNetworkAccess: 'Enabled'"),
    'ps-rule.yaml': (content) =>
      `${content}\nsuppression:\n  Toolkit.Azure.PrivateByDefault:\n    # BCP-31: the payment provider calls back over the internet; it can't reach a private endpoint.\n    - shopdevordersst\n`,
  });

  assert.deepEqual(failures(psRuleResults(root)), []);
});
