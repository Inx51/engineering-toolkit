// The Kubernetes templates (a Host folder, the namespace folder, `.kube-linter.yaml`, `policy/*.rego`) checked
// with the real tools, offline: every overlay builds with kustomize and passes kube-linter and conftest; each
// enforced rule fails its own copy. Needs kustomize, kube-linter and conftest (user approved 2026-12-12);
// skipped without them. Nothing here talks to a cluster or a cloud: the tools run with a PATH that has no
// Windows folders, so the Windows `az` and `kubectl` are out of reach.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const templates = fileURLToPath(new URL('../plugins/toolkit-infra/skills/scaffold/templates/kubernetes/', import.meta.url));

const env = { ...process.env, PATH: process.env.PATH.split(':').filter((folder) => !folder.startsWith('/mnt/')).join(':') };
const run = (cwd, tool, ...args) => spawnSync(tool, args, { cwd, encoding: 'utf8', env });
const has = (tool, ...args) => run(tmpdir(), tool, ...args).status === 0;
const skip = has('kustomize', 'version') && has('kube-linter', 'version') && has('conftest', '--version')
  ? false
  : 'kustomize, kube-linter or conftest is not installed';

const placeholders = { '{host}': 'orders-api', '{system}': 'shop', '{registry}': 'shopacr.azurecr.io' };

const filesUnder = (root) =>
  readdirSync(root).flatMap((name) => {
    const path = join(root, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [path];
  });

// Copies a template folder, naming each `overlays/env` after the environments and filling the placeholders.
const copyFolder = (from, to, environments) => {
  for (const file of filesUnder(from)) {
    const path = relative(from, file);
    const targets = path.includes('overlays/env/')
      ? environments.map((name) => [path.replace('overlays/env/', `overlays/${name}/`), name])
      : [[path, undefined]];
    for (const [target, name] of targets) {
      let content = readFileSync(file, 'utf8');
      for (const [key, value] of Object.entries({ ...placeholders, '{env}': name ?? '' })) content = content.replaceAll(key, value);
      mkdirSync(dirname(join(to, target)), { recursive: true });
      writeFileSync(join(to, target), content);
    }
  }
};

const environments = ['dev', 'prod'];

// changes: path → new content, a function of the old content, or null to delete.
const repo = (changes = {}) => {
  const root = mkdtempSync(join(tmpdir(), 'toolkit-k8s-'));
  copyFolder(join(templates, 'host'), join(root, 'orders-api'), environments);
  copyFolder(join(templates, 'namespace'), join(root, 'namespace'), environments);
  cpSync(join(templates, '.kube-linter.yaml'), join(root, '.kube-linter.yaml'));
  cpSync(join(templates, 'policy'), join(root, 'policy'), { recursive: true });
  for (const [path, change] of Object.entries(changes)) {
    if (change === null) {
      rmSync(join(root, path));
      continue;
    }
    const content = typeof change === 'function' ? change(readFileSync(join(root, path), 'utf8')) : change;
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
};

const output = (result) => `${result.stdout}\n${result.stderr}`;

// Builds an overlay into built/{folder}-{env}.yaml and returns that path.
const build = (root, folder, environment) => {
  const result = run(root, 'kustomize', 'build', `${folder}/overlays/${environment}`);
  assert.equal(result.status, 0, output(result));
  const path = join(root, 'built', `${folder}-${environment}.yaml`);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, result.stdout);
  return relative(root, path);
};

const sources = (root) =>
  filesUnder(root)
    .map((file) => relative(root, file))
    .filter((path) => /\.ya?ml$/.test(path) && !path.startsWith('built/') && !path.startsWith('.') && !path.startsWith('policy/'));

const lint = (root, built) => run(root, 'kube-linter', 'lint', '--config', '.kube-linter.yaml', built);
const policies = (root, built) => run(root, 'conftest', 'test', '--combine', '--no-color', '--policy', 'policy', built);
const layout = (root) => run(root, 'conftest', 'test', '--combine', '--no-color', '--policy', 'policy', '--namespace', 'layout', ...sources(root));

test('Given_the_templates_When_every_overlay_is_built_and_checked_Then_all_pass', { skip }, () => {
  const root = repo();

  for (const folder of ['orders-api', 'namespace']) {
    for (const environment of environments) {
      const built = build(root, folder, environment);
      for (const result of [lint(root, built), policies(root, built)]) assert.equal(result.status, 0, output(result));
    }
  }
  const result = layout(root);
  assert.equal(result.status, 0, output(result));
});

test('Given_the_prod_overlay_with_both_components_When_built_and_checked_Then_it_passes', { skip }, () => {
  const root = repo({
    'orders-api/overlays/prod/kustomization.yaml': (content) =>
      content.replace('# components:\n#   - ../../components/hpa\n#   - ../../components/pdb', 'components:\n  - ../../components/hpa\n  - ../../components/pdb').replace('count: 1', 'count: 3'),
  });

  const built = build(root, 'orders-api', 'prod');

  for (const result of [lint(root, built), policies(root, built)]) assert.equal(result.status, 0, output(result));
  assert.match(readFileSync(join(root, built), 'utf8'), /kind: PodDisruptionBudget/);
});

// ---- kubeconform (K8S-50), with the Tool Catalogue's CI command. Needs kubeconform (user approved 2026-12-13) and
// the Kubernetes JSON schemas it fetches from GitHub; skipped without kubeconform.

const skipKubeconform = skip || (has('kubeconform', '-v') ? false : 'kubeconform is not installed');
const catalogueTool = (id) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(`../plugins/toolkit/catalogue/tools/${id}.json`, import.meta.url)), 'utf8'));

// Renders every overlay into rendered/ (where the pipeline's kustomize step puts them) and runs kubeconform's CI command.
const kubeconform = (root) => {
  for (const folder of ['orders-api', 'namespace']) for (const environment of environments) build(root, folder, environment);
  cpSync(join(root, 'built'), join(root, 'rendered'), { recursive: true });
  return run(root, 'bash', '-c', catalogueTool('kubeconform').ci);
};

test('Given_every_overlay_rendered_When_kubeconform_runs_Then_all_match_the_Kubernetes_schemas', { skip: skipKubeconform }, () => {
  const root = repo({
    'orders-api/overlays/prod/kustomization.yaml': (content) =>
      content.replace('# components:\n#   - ../../components/hpa\n#   - ../../components/pdb', 'components:\n  - ../../components/hpa\n  - ../../components/pdb').replace('count: 1', 'count: 3'),
  });

  const result = kubeconform(root);

  assert.equal(result.status, 0, output(result));
  assert.match(result.stdout, /Invalid: 0, Errors: 0, Skipped: 0/);
});

test('Given_a_misspelt_field_in_the_Deployment_When_kubeconform_runs_Then_it_fails_on_it', { skip: skipKubeconform }, () => {
  const root = repo({ 'orders-api/base/deployment.yaml': (content) => content.replace(/^spec:\n/m, 'spec:\n  replica: 2\n') });

  const result = kubeconform(root);

  assert.notEqual(result.status, 0);
  assert.match(output(result), /replica/);
});

const deployment = 'orders-api/base/deployment.yaml';
const prod = 'orders-api/overlays/prod/kustomization.yaml';

const builtViolations = {
  'an image by tag (K8S-04)': [
    { [prod]: (content) => content.replace(/digest: sha256:0+/, 'newTag: "1.2.3"') },
    'policies',
    'K8S-04',
  ],
  'a plain Secret with values (K8S-21)': [
    {
      'orders-api/overlays/prod/secret.yaml': 'apiVersion: v1\nkind: Secret\nmetadata:\n  name: orders-api-db\nstringData:\n  password: hunter2\n',
      [prod]: (content) => content.replace('  - ../../base', '  - ../../base\n  - secret.yaml'),
    },
    'policies',
    'K8S-21',
  ],
  'no seccomp profile (K8S-40)': [
    { [deployment]: (content) => content.replace(/ {8}seccompProfile:\n {10}type: RuntimeDefault\n/, '') },
    'policies',
    'seccomp',
  ],
  'capabilities not dropped (K8S-40)': [
    { [deployment]: (content) => content.replace(/ {12}capabilities:\n {14}drop:\n {16}- ALL\n/, '') },
    'policies',
    'capabilities',
  ],
  'a mounted service account token (K8S-40)': [
    { [deployment]: (content) => content.replace('      automountServiceAccountToken: false\n', '') },
    'policies',
    'automountServiceAccountToken',
  ],
  'a liveness probe off /alive (K8S-30)': [
    { [deployment]: (content) => content.replace('path: /alive', 'path: /healthz') },
    'policies',
    '/alive',
  ],
  'a Host without a NetworkPolicy (K8S-40)': [
    { 'orders-api/base/kustomization.yaml': (content) => content.replace('  - networkpolicy.yaml\n', '') },
    'policies',
    'NetworkPolicy',
  ],
  'running as root (K8S-40)': [
    { [deployment]: (content) => content.replace('runAsNonRoot: true\n        runAsUser: 1654', 'runAsUser: 0') },
    'lint',
    'run-as-non-root',
  ],
  'a writable root filesystem (K8S-40)': [
    { [deployment]: (content) => content.replace('readOnlyRootFilesystem: true', 'readOnlyRootFilesystem: false') },
    'lint',
    'no-read-only-root-fs',
  ],
  'privilege escalation (K8S-40)': [
    { [deployment]: (content) => content.replace('allowPrivilegeEscalation: false', 'allowPrivilegeEscalation: true') },
    'lint',
    'privilege-escalation-container',
  ],
  'no memory request (K8S-30)': [
    {
      [deployment]: (content) => content.replace(/ {10}resources:\n[\s\S]*? {12}limits:\n {14}memory: 256Mi\n/, ''),
      [prod]: (content) => content.replace(/patches:[\s\S]*$/, ''),
    },
    'lint',
    'unset-memory-requirements',
  ],
  'the default service account by name (K8S-40)': [
    // kube-linter's default-service-account check stays quiet while the token isn't mounted; conftest catches it.
    { [deployment]: (content) => content.replace('serviceAccountName: orders-api', 'serviceAccountName: default') },
    'policies',
    'ServiceAccount',
  ],
  'no service account named (K8S-40)': [
    { [deployment]: (content) => content.replace('      serviceAccountName: orders-api\n', '') },
    'policies',
    'ServiceAccount',
  ],
};

for (const [situation, [changes, checker, expected]] of Object.entries(builtViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_the_prod_overlay_is_checked_Then_it_fails`, { skip }, () => {
    const root = repo(changes);
    const built = build(root, 'orders-api', 'prod');

    const result = checker === 'lint' ? lint(root, built) : policies(root, built);

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(expected.replace(/[/.]/g, '\\$&')));
  });
}

const layoutViolations = {
  'a namespace in base (K8S-11)': [
    { 'orders-api/base/kustomization.yaml': (content) => content.replace('kind: Kustomization\n', 'kind: Kustomization\nnamespace: shop-dev\n') },
    'K8S-11',
  ],
  'a namespace on a base resource (K8S-11)': [
    { 'orders-api/base/service.yaml': (content) => content.replace('  name: orders-api\n', '  name: orders-api\n  namespace: shop-dev\n') },
    'K8S-11',
  ],
  'an image in base (K8S-04)': [
    { [deployment]: (content) => content.replace('image: orders-api', 'image: shopacr.azurecr.io/orders-api:1.2.3') },
    'K8S-04',
  ],
  'images set in base (K8S-04)': [
    { 'orders-api/base/kustomization.yaml': (content) => `${content}images:\n  - name: orders-api\n    newTag: latest\n` },
    'K8S-04',
  ],
  'an overlay without a namespace (K8S-11)': [{ [prod]: (content) => content.replace('namespace: shop-prod\n', '') }, 'K8S-11'],
  'a manifest outside base, components and overlays (K8S-02)': [
    { 'orders-api/extra.yaml': 'apiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: extra\n' },
    'K8S-02',
  ],
};

for (const [situation, [changes, expected]] of Object.entries(layoutViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_the_layout_is_checked_Then_it_fails`, { skip }, () => {
    const root = repo(changes);

    const result = layout(root);

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(expected));
  });
}

// K8S-41: loosening is allowed with a written reason, never without one.
const loosenedSeccomp = (reason) => ({
  [deployment]: (content) =>
    content
      .replace(/ {8}seccompProfile:\n {10}type: RuntimeDefault\n/, '')
      .replace('      labels:\n        app.kubernetes.io/name: orders-api\n    spec:', `      labels:\n        app.kubernetes.io/name: orders-api\n      annotations:\n        toolkit.k8s/loosen-seccomp: "${reason}"\n    spec:`),
});

test('Given_a_loosened_setting_with_a_reason_When_checked_Then_it_passes', { skip }, () => {
  const root = repo(loosenedSeccomp('the vendor agent needs unconfined syscalls; ticket OPS-12'));
  const built = build(root, 'orders-api', 'prod');

  const result = policies(root, built);

  assert.equal(result.status, 0, output(result));
});

test('Given_a_loosened_setting_without_a_reason_When_checked_Then_it_fails', { skip }, () => {
  const root = repo(loosenedSeccomp(''));
  const built = build(root, 'orders-api', 'prod');

  const result = policies(root, built);

  assert.notEqual(result.status, 0, output(result));
  assert.match(output(result), /seccomp/);
});

test('Given_a_kube_linter_check_ignored_with_a_reason_When_linted_Then_it_passes', { skip }, () => {
  const root = repo({
    [deployment]: (content) =>
      content
        .replace('readOnlyRootFilesystem: true', 'readOnlyRootFilesystem: false')
        .replace('kind: Deployment\nmetadata:\n  name: orders-api\n', 'kind: Deployment\nmetadata:\n  name: orders-api\n  annotations:\n    ignore-check.kube-linter.io/no-read-only-root-fs: "the legacy runtime writes to /app/cache; ticket OPS-13"\n'),
  });
  const built = build(root, 'orders-api', 'prod');

  const result = lint(root, built);

  assert.equal(result.status, 0, output(result));
});

// The host.md recipe's workload identity: the overlay mounts the token with the loosening reason (K8S-41) and
// marks the ServiceAccount and pods for Azure workload identity.
const workloadIdentity = (reason) => ({
  [prod]: (content) =>
    `${content}
  - target:
      kind: Deployment
      name: orders-api
    patch: |-
      apiVersion: apps/v1
      kind: Deployment
      metadata:
        name: orders-api
      spec:
        template:
          metadata:
            labels:
              azure.workload.identity/use: "true"
            annotations:
              toolkit.k8s/loosen-automount-token: "${reason}"
          spec:
            automountServiceAccountToken: true
  - target:
      kind: ServiceAccount
      name: orders-api
    patch: |-
      apiVersion: v1
      kind: ServiceAccount
      metadata:
        name: orders-api
        annotations:
          azure.workload.identity/client-id: 00000000-0000-0000-0000-000000000000
      automountServiceAccountToken: true
`,
});

test('Given_workload_identity_with_a_reason_When_built_and_checked_Then_it_passes', { skip }, () => {
  const root = repo(workloadIdentity('workload identity: the Host reads its Key Vault with its own federated token'));
  const built = build(root, 'orders-api', 'prod');

  for (const result of [lint(root, built), policies(root, built)]) assert.equal(result.status, 0, output(result));
  assert.match(readFileSync(join(root, built), 'utf8'), /automountServiceAccountToken: true/);
});

test('Given_workload_identity_without_a_reason_When_checked_Then_it_fails', { skip }, () => {
  const root = repo(workloadIdentity(''));
  const built = build(root, 'orders-api', 'prod');

  const result = policies(root, built);

  assert.notEqual(result.status, 0, output(result));
  assert.match(output(result), /automountServiceAccountToken/);
});
