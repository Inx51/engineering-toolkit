// /toolkit:init's questions (SPEC 5.12, ticket 34): every per-project question for the repo's role, each with a
// default. What the scan can tell is shown as found; what a Profile already answers is shown as answered; the
// rest is asked. Provider-specific defaults only when the scan finds that provider (*Rule*).
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { loadCatalogue } from './catalogue.mjs';
import { readTextIfExists } from './files.mjs';
import { FRONTEND_PACKAGES, filesOf } from './workspace-scan.mjs';

const STACK_MARKERS = [
  { stack: 'dotnet', matches: (file) => /\.(slnx?|csproj)$/.test(file) },
  { stack: 'go', matches: (file) => basename(file) === 'go.mod' },
  { stack: 'bicep', matches: (file) => file.endsWith('.bicep') },
  { stack: 'kubernetes', matches: (file) => basename(file) === 'kustomization.yaml' },
];

const APP_STACKS = ['dotnet', 'go', 'typescript'];

const CI_HOSTS = [
  { platform: 'github', matches: /github\.com[:/]/ },
  { platform: 'azure-devops', matches: /dev\.azure\.com|\.visualstudio\.com/ },
  { platform: 'gitlab', matches: /gitlab\.com[:/]/ },
];

const CI_FILES = [
  { platform: 'github', matches: (file) => file.startsWith('.github/workflows/') },
  { platform: 'azure-devops', matches: (file) => /(^|\/)azure-pipelines[^/]*\.ya?ml$/.test(file) },
  { platform: 'gitlab', matches: (file) => file === '.gitlab-ci.yml' },
];

// Signs that the repo already runs on Azure: Bicep, azd, or an Azure SDK package.
const AZURE_FILES = [(file) => file.endsWith('.bicep'), (file) => basename(file) === 'azure.yaml'];
const AZURE_PACKAGES = [/Include="(Microsoft\.)?Azure\./, /"@azure\//, /github\.com\/Azure\//];
const PACKAGE_FILES = (file) => /(\.csproj|package\.json|go\.mod)$/.test(file);

const remoteOf = (repo) => {
  try {
    return execFileSync('git', ['remote', 'get-url', 'origin'], { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return '';
  }
};

const ciPlatformOf = (repo, files) => {
  const remote = remoteOf(repo);
  const byRemote = CI_HOSTS.find((host) => host.matches.test(remote));
  return byRemote?.platform ?? CI_FILES.find((ci) => files.some(ci.matches))?.platform ?? null;
};

const frameworkOf = async (repo, files) => {
  for (const file of files.filter((f) => basename(f) === 'package.json')) {
    const { dependencies = {}, devDependencies = {} } = JSON.parse(await readFile(join(repo, file), 'utf8'));
    const found = FRONTEND_PACKAGES.find((name) => name in dependencies || name in devDependencies);
    if (found) return found.replace(/^@sveltejs\/kit$/, 'svelte').replace(/^@angular\/core$/, 'angular');
  }
  return null;
};

const usesAzure = async (repo, files) => {
  if (files.some((file) => AZURE_FILES.some((matches) => matches(file)))) return true;
  for (const file of files.filter(PACKAGE_FILES)) {
    const text = (await readTextIfExists(join(repo, file))) ?? '';
    if (AZURE_PACKAGES.some((pattern) => pattern.test(text))) return true;
  }
  return false;
};

/** What the scan can tell: stacks, frontend framework, CI platform, whether Azure is in use. */
export const initFacts = async (repo) => {
  const files = filesOf(repo).filter((file) => !file.startsWith('.toolkit/'));
  const framework = await frameworkOf(repo, files);
  const marked = STACK_MARKERS.filter((marker) => files.some(marker.matches)).map((marker) => marker.stack);
  const stacks = framework ? [...marked, 'typescript'] : marked;
  return { stacks, framework, ci_platform: ciPlatformOf(repo, files), azure: await usesAzure(repo, files) };
};

const STACK_NAMES = { dotnet: '.NET', go: 'Go', typescript: 'TypeScript', bicep: 'Bicep', kubernetes: 'Kubernetes', 'cross-stack': 'cross-stack' };

const toolDefaults = (stack) => {
  const { cells } = loadCatalogue();
  const ids = Object.entries(cells).filter(([cell]) => cell.endsWith(`/${stack}`)).flatMap(([, options]) => options[0]);
  return [...new Set(ids)];
};

// A tool another stack's recorded answer already chose (e.g. oasdiff, cross-stack) is not offered again.
const chosenOutside = (answers, stack) =>
  new Set(Object.entries(answers).filter(([id]) => id.startsWith('tools.') && id !== `tools.${stack}`).flatMap(([, ids]) => ids ?? []));

const toolQuestion = (answers) => (stack) => ({
  id: `tools.${stack}`,
  label: `Tools (${STACK_NAMES[stack]})`,
  question: `Which ${STACK_NAMES[stack]} tools? (Tool Catalogue; first option per concern recommended)`,
  scope: 'repo',
  default: toolDefaults(stack).filter((id) => !chosenOutside(answers, stack).has(id)),
});

// Each question: label (for PROFILE.md), question, scope (system answers belong in the shared Profile),
// default (facts → value), and the roles that ask it.
const QUESTIONS = [
  { id: 'stacks', label: 'Stacks', question: 'Which stacks (found and planned)?', scope: 'repo', roles: ['app', 'frontend', 'kubernetes', 'bicep'], default: (f) => f.stacks, found: (f) => (f.stacks.length > 0 ? f.stacks : undefined) },
  { id: 'frontend_framework', label: 'Frontend framework', question: 'Which frontend framework?', scope: 'repo', roles: ['frontend'], default: () => null, found: (f) => f.framework ?? undefined },
  { tools: true },
  { id: 'security_tools', label: 'Third-party security tools', question: 'Any third-party security tools the project already uses (e.g. SonarQube)?', scope: 'repo', roles: ['app', 'frontend'], default: () => 'none' },
  { id: 'ci_platform', label: 'CI platform', question: 'Which CI platform runs the build pipeline?', scope: 'system', roles: ['app', 'frontend', 'kubernetes', 'bicep'], default: (f) => f.ci_platform, found: (f) => f.ci_platform ?? undefined },
  { id: 'flags', label: 'Feature flags', question: 'Feature flag library and source?', scope: 'repo', roles: ['app', 'frontend'], default: () => "the stack's flag library + the app's configuration (FLG-04)" },
  { id: 'environments', label: 'Environments', question: 'Which environments?', scope: 'system', roles: ['app', 'frontend', 'kubernetes', 'bicep'], default: () => 'local, dev, test, prod' },
  { id: 'subscriptions', label: 'Environment → subscription', question: 'How do environments map to subscriptions?', scope: 'system', roles: ['bicep'], default: () => 'one subscription per environment' },
  { id: 'tags', label: 'Tag convention', question: 'Which tags does every resource carry?', scope: 'system', roles: ['bicep'], default: () => 'system, environment, owner' },
  { id: 'idp', label: 'Identity provider', question: 'Which identity provider (OIDC)?', scope: 'system', roles: ['app', 'frontend'], default: () => null },
  { id: 'secret_mechanism', label: 'Secret mechanism', question: 'How do secrets reach the app?', scope: 'system', roles: ['app', 'kubernetes'], default: (f) => (f.azure ? 'Key Vault via the Secrets Store CSI driver' : null) },
  { id: 'registry', label: 'Container registry', question: 'Which container registry?', scope: 'system', roles: ['app'], default: (f) => (f.azure ? 'ACR' : null) },
  { id: 'cluster', label: 'Cluster type and auth', question: 'Which cluster type and how does the pipeline authenticate?', scope: 'system', roles: ['app', 'kubernetes'], default: (f) => (f.azure ? 'AKS with Entra ID (kubelogin)' : null) },
  { id: 'build_agents', label: 'Build agents', question: 'Hosted or self-hosted build agents?', scope: 'system', roles: ['app', 'frontend', 'kubernetes', 'bicep'], default: () => 'hosted' },
  { id: 'telemetry', label: 'Telemetry destination', question: 'Where does telemetry go?', scope: 'system', roles: ['app'], default: (f) => (f.azure ? 'Azure Monitor via OTLP (OTEL_* environment variables)' : 'OTLP via OTEL_* environment variables') },
  { id: 'broker', label: 'Broker transport', question: 'Which MessageBus transport?', scope: 'repo', roles: ['app'], default: () => 'InProcess' },
  { id: 'styling', label: 'Frontend styling', question: 'How is the frontend styled?', scope: 'repo', roles: ['frontend'], default: () => "the framework's scoped styles + design tokens" },
  { id: 'cms', label: 'CMS for translations', question: 'Which CMS holds translations, if any?', scope: 'repo', roles: ['frontend'], default: () => 'none' },
];

// Answers other skills record through `init.mjs write` (the Advisor: the confirmed shape, MOD-03).
const OTHER_LABELS = { shape: 'System shape' };

/** A question's label for PROFILE.md, by id. */
export const labelOf = (id) =>
  id.startsWith('tools.')
    ? `Tools (${STACK_NAMES[id.slice(6)] ?? id.slice(6)})`
    : (QUESTIONS.find((q) => q.id === id)?.label ?? OTHER_LABELS[id] ?? id);

const rolesOf = (facts) => {
  const roles = new Set(facts.stacks.filter((stack) => ['kubernetes', 'bicep'].includes(stack)));
  if (facts.stacks.some((stack) => APP_STACKS.includes(stack) && stack !== 'typescript')) roles.add('app');
  if (facts.framework) roles.add('frontend');
  return roles;
};

const expand = (facts, answers) => (definition) => {
  if (!definition.tools) return [{ ...definition, default: definition.default(facts) }];
  return [...facts.stacks, 'cross-stack'].map(toolQuestion(answers));
};

const statusOf = (facts, answers) => (question) => {
  const { roles, found, ...shown } = question;
  const value = found?.(facts);
  if (value !== undefined) return { ...shown, status: 'found', value };
  if (question.id in answers) return { ...shown, status: 'answered', value: answers[question.id] };
  return { ...shown, status: 'ask' };
};

/** The question list for the repo's roles, given its facts and the answers its Profiles already hold. */
export const questionsFor = (facts, answers) => {
  const roles = rolesOf(facts);
  return QUESTIONS.filter((q) => q.tools || q.roles.some((role) => roles.has(role)))
    .flatMap(expand(facts, answers))
    .map(statusOf(facts, answers));
};

/** The system-wide questions for a shared Profile (SPEC 5.11): every one, whatever the repo's roles, scan values as defaults. */
export const systemQuestions = (facts) =>
  QUESTIONS.filter((q) => q.scope === 'system')
    .flatMap(expand(facts, {}))
    .map(statusOf(facts, {}));
