// /toolkit:init's build pipeline (SPEC 5.12 step 3; DLV-04, DLV-05): build, tests, secret scan, dependency audit,
// OpenAPI drift + breaking changes, image build + SBOM + scan, from the answered CI platform and the chosen tools'
// catalogue entries. Release binaries are installed from their pinned linux-x64 asset and checked against its
// sha256 (TLS-01). Steps share two variables: BASE (the commit to compare with) and IMAGE (an image just built).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadCatalogue } from './catalogue.mjs';
import { applied, changeOf, recordedAnswers } from './init-write.mjs';
import { filesOf } from './workspace-scan.mjs';

const ACTIONS = JSON.parse(readFileSync(fileURLToPath(new URL('../../catalogue/ci-actions.json', import.meta.url)), 'utf8'));

const HEADER = '# Written by /toolkit:init from the Tool Catalogue (DLV-04, DLV-05). Re-run init to change it; it shows the diff first.';

// ---- what the pipeline does, platform-neutral: setups, then steps of { name, dir, lines }

const STACK_STEPS = {
  dotnet: ['dotnet restore', 'dotnet build --no-restore -warnaserror', 'dotnet test --no-build'],
  go: ['go build ./...', 'go test ./...'],
  typescript: ['npm ci', 'npm test'],
};

const STACK_MARKERS = {
  dotnet: (file) => /\.(slnx?)$/.test(file),
  go: (file) => posix.basename(file) === 'go.mod',
  typescript: (file) => posix.basename(file) === 'package.json' && !file.includes('node_modules/'),
};

const byDepth = (a, b) => a.split('/').length - b.split('/').length || a.localeCompare(b);

const dirOf = (files, stack) => {
  const [marker] = files.filter(STACK_MARKERS[stack] ?? (() => false)).sort(byDepth);
  return marker ? posix.dirname(marker) : '.';
};

/** Tool ids per stack, each tool once, under the first stack whose answer names it. */
const toolsByStack = (answers) => {
  const seen = new Set();
  const stacks = [...(answers.stacks ?? []), 'cross-stack'];
  return stacks.map((stack) => {
    const ids = (answers[`tools.${stack}`] ?? []).filter((id) => !seen.has(id));
    ids.forEach((id) => seen.add(id));
    return { stack, ids };
  });
};

const STEP_NAMES = {
  dotnet: 'Build, test and check (.NET)',
  go: 'Build, test and check (Go)',
  typescript: 'Build, test and check (TypeScript)',
  bicep: 'Check (Bicep)',
  kubernetes: 'Render and check (Kubernetes)',
  'cross-stack': 'Repo-wide checks',
};

const PHASE_ORDER = ['prepare', 'check'];
const IMAGE_PHASES = ['image-prepare', 'image'];

// Each command once in the whole pipeline: a tool whose command the stack build already runs adds nothing.
const checkCommands = (catalogue, ids, taken) => {
  const commands = ids
    .map((id) => catalogue.tools.get(id))
    .filter((tool) => tool?.ci && PHASE_ORDER.includes(tool.ci_phase ?? 'check'))
    .sort((a, b) => PHASE_ORDER.indexOf(a.ci_phase ?? 'check') - PHASE_ORDER.indexOf(b.ci_phase ?? 'check'))
    .map((tool) => tool.ci);
  const fresh = [...new Set(commands)].filter((command) => !taken.has(command));
  fresh.forEach((command) => taken.add(command));
  return fresh;
};

const stackStep = (catalogue, files, taken) => ({ stack, ids }) => {
  const own = STACK_STEPS[stack] ?? [];
  own.forEach((line) => taken.add(line));
  const lines = [...own, ...checkCommands(catalogue, ids, taken)];
  const dir = stack === 'cross-stack' ? '.' : dirOf(files, stack);
  return lines.length > 0 ? { name: STEP_NAMES[stack], dir, lines } : undefined;
};

const imageTag = (dockerfile) => `local/${dirname(dockerfile).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'app'}:ci`;

const imageSteps = (catalogue, ids, dockerfiles) => {
  const tools = ids.map((id) => catalogue.tools.get(id)).filter((tool) => tool?.ci);
  const inPhase = (phase) => tools.filter((tool) => tool.ci_phase === phase).map((tool) => tool.ci);
  return dockerfiles.map((file) => ({
    name: `Build and scan the image (${file})`,
    dir: '.',
    lines: [`IMAGE="${imageTag(file)}"`, `docker build -t "$IMAGE" -f ${file} ${dirname(file)}`, ...inPhase('image-prepare'), ...inPhase('image')],
  }));
};

// ---- installing the chosen tools

const INSTALL_DIR = '$HOME/.local/bin';

const releaseBinary = (tool) => {
  const { url, sha256 } = tool.install.assets['linux-x64'];
  const bin = tool.install.bin ?? tool.id;
  const asset = `"$tmp/${tool.id}"`;
  const unpack = url.endsWith('.tar.gz')
    ? [`mkdir -p "$tmp/${tool.id}.d" && tar -xzf ${asset} -C "$tmp/${tool.id}.d"`, `install -m 0755 "$(find "$tmp/${tool.id}.d" -type f -name ${bin} | head -n 1)" "${INSTALL_DIR}/${bin}"`]
    : [`install -m 0755 ${asset} "${INSTALL_DIR}/${bin}"`];
  return [`# ${tool.name} ${tool.version}`, `curl -sSfL -o ${asset} "${url}"`, `echo "${sha256}  $tmp/${tool.id}" > "$tmp/${tool.id}.sha256"`, `sha256sum -c "$tmp/${tool.id}.sha256"`, ...unpack];
};

const INSTALLS = {
  'release-binary': releaseBinary,
  'go-install': (tool) => [`go install ${tool.install.command}@${tool.version}`],
  'dotnet-tool': (tool) => [`dotnet tool install --global ${tool.install.package} --version ${tool.version}`],
  psgallery: (tool) => [`pwsh -NoProfile -Command "${tool.install.modules.map((m) => `Install-PSResource -Name ${m.name} -Version ${m.version} -TrustRepository`).join('; ')}"`],
  pypi: (tool) => [`python3 -m pip install --user ${tool.install.package}==${tool.version}`],
};

// Tools that only run on a schedule (Renovate) or come with the project's packages need no install step.
const installStep = (catalogue, ids, addPath) => {
  const tools = ids.map((id) => catalogue.tools.get(id)).filter((tool) => tool?.ci && INSTALLS[tool.install.kind]);
  if (tools.length === 0) return [];
  const lines = ['mkdir -p "$HOME/.local/bin"', 'tmp="$(mktemp -d)"', ...tools.flatMap((tool) => INSTALLS[tool.install.kind](tool))];
  const paths = [INSTALL_DIR, '$HOME/.dotnet/tools', '$(go env GOPATH 2>/dev/null || echo "$HOME/go")/bin'];
  return [{ name: 'Install the pinned tools', dir: '.', lines: [...lines, ...paths.map(addPath)] }];
};

/** The bash lines installing the given catalogue tools on GitHub Actions (the plugin repo's own CI uses them too). */
export const githubInstallLines = (ids) => {
  const catalogue = loadCatalogue();
  const unknown = ids.filter((id) => !catalogue.tools.has(id));
  if (unknown.length > 0) throw new Error(`not in the Tool Catalogue: ${unknown.join(', ')}`);
  return runLines(installStep(catalogue, ids, github.addPath)[0]?.lines ?? []);
};

// ---- platforms

const runLines = (lines) => ['set -euo pipefail', ...lines];

const block = (lines, indent) => lines.map((line) => `${indent}${line}`).join('\n');

const github = {
  path: '.github/workflows/build.yml',
  addPath: (dir) => `echo "${dir}" >> "$GITHUB_PATH"`,
  base: [
    'base="${PR_BASE:-${PUSH_BASE:-}}"',
    'if ! git cat-file -e "$base^0" 2>/dev/null; then base="$(git rev-parse HEAD~1 2>/dev/null || git rev-parse HEAD)"; fi',
    'echo "BASE=$base" >> "$GITHUB_ENV"',
  ],
  setups: (facts) => [
    ...(facts.globalJson ? [`      - uses: ${ACTIONS.github['setup-dotnet'].uses} # ${ACTIONS.github['setup-dotnet'].version}\n        with:\n          global-json-file: global.json`] : []),
    ...(facts.stacks.includes('typescript') ? [`      - uses: ${ACTIONS.github['setup-node'].uses} # ${ACTIONS.github['setup-node'].version}\n        with:\n          node-version: lts/*`] : []),
  ],
  step: ({ name, dir, lines, env }) =>
    [`      - name: ${JSON.stringify(name)}`,
      ...(dir !== '.' ? [`        working-directory: ${dir}`] : []),
      ...(env ? ['        env:', ...Object.entries(env).map(([key, value]) => `          ${key}: ${value}`)] : []),
      '        run: |', block(runLines(lines), '          ')].join('\n'),
  render(facts, steps) {
    const checkout = ACTIONS.github.checkout;
    const baseStep = this.step({ name: 'Find the commit to compare with', dir: '.', lines: this.base, env: { PR_BASE: '${{ github.event.pull_request.base.sha }}', PUSH_BASE: '${{ github.event.before }}' } });
    return [HEADER, 'name: build', 'on:', '  push:', `    branches: [${facts.trunk}]`, '  pull_request:', `    branches: [${facts.trunk}]`,
      'permissions:', '  contents: read', 'jobs:', '  build:', '    runs-on: ubuntu-latest', '    steps:',
      `      - uses: ${checkout.uses} # ${checkout.version}`, '        with:', '          fetch-depth: 0', baseStep,
      ...this.setups(facts), ...steps.map((step) => this.step(step)), ''].join('\n');
  },
};

const azureDevops = {
  path: 'azure-pipelines.yml',
  addPath: (dir) => `echo "##vso[task.prependpath]${dir}"`,
  base: [
    'if [ -n "${SYSTEM_PULLREQUEST_TARGETBRANCH:-}" ]; then base="$(git merge-base HEAD "origin/${SYSTEM_PULLREQUEST_TARGETBRANCH#refs/heads/}")"; else base="$(git rev-parse HEAD~1 2>/dev/null || git rev-parse HEAD)"; fi',
    'echo "##vso[task.setvariable variable=BASE]$base"',
  ],
  setups: (facts) => [
    ...(facts.globalJson ? [`  - task: ${ACTIONS['azure-devops']['use-dotnet']}\n    inputs:\n      useGlobalJson: true`] : []),
    ...(facts.stacks.includes('typescript') ? [`  - task: ${ACTIONS['azure-devops']['use-node']}\n    inputs:\n      version: '24.x'`] : []),
  ],
  step: ({ name, dir, lines }) =>
    ['  - script: |', block(runLines(lines), '      '), `    displayName: ${JSON.stringify(name)}`,
      ...(dir !== '.' ? [`    workingDirectory: ${dir}`] : [])].join('\n'),
  render(facts, steps) {
    return [HEADER, 'trigger:', '  branches:', `    include: [${facts.trunk}]`, 'pr:', '  branches:', `    include: [${facts.trunk}]`,
      'pool:', '  vmImage: ubuntu-latest', 'steps:', '  - checkout: self', '    fetchDepth: 0',
      this.step({ name: 'Find the commit to compare with', dir: '.', lines: this.base }),
      ...this.setups(facts), ...steps.map((step) => this.step(step)), ''].join('\n');
  },
};

const PLATFORMS = { github, 'azure-devops': azureDevops };

const trunkOf = (repo) => {
  const has = (branch) => {
    try {
      execFileSync('git', ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}`], { cwd: repo, stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  };
  return !has('main') && has('master') ? 'master' : 'main';
};

const stepsOf = (repo, answers, platform) => {
  const catalogue = loadCatalogue();
  const files = filesOf(repo);
  const groups = toolsByStack(answers);
  const ids = groups.flatMap((group) => group.ids);
  const taken = new Set();
  const dockerfiles = files.filter((file) => posix.basename(file) === 'Dockerfile');
  const usable = dockerfiles.length > 0 ? ids : ids.filter((id) => !IMAGE_PHASES.includes(catalogue.tools.get(id)?.ci_phase));
  return [
    ...installStep(catalogue, usable, platform.addPath),
    ...groups.map(stackStep(catalogue, files, taken)).filter(Boolean),
    ...imageSteps(catalogue, ids, dockerfiles),
  ];
};

/** The pipeline file for the answered CI platform; `{ error }` when the platform is not answered yet. */
export const writePipeline = async (repo, { dryRun = false } = {}) => {
  const answers = await recordedAnswers(repo);
  const platform = PLATFORMS[answers.ci_platform];
  if (!platform) return { error: `No pipeline: answer ci_platform (github or azure-devops) first; it is ${JSON.stringify(answers.ci_platform ?? null)}.` };
  const facts = { stacks: answers.stacks ?? [], trunk: trunkOf(repo), globalJson: filesOf(repo).includes('global.json') };
  const content = platform.render(facts, stepsOf(repo, answers, platform));
  return { changes: await applied(repo, [await changeOf(repo, platform.path, () => content)], dryRun) };
};
