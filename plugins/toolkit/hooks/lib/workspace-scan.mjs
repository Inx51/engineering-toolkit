// The scripted part of toolkit:scan-workspace (SPEC 3, 5.7): the workspace root, and per repo its roles
// from marker files, its HEAD and the scan date. Judgement (systems, shape, Hosts, Modules) is the skill's.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

export const FRONTEND_PACKAGES = [
  'react', 'vue', 'svelte', '@sveltejs/kit', '@angular/core', 'next', 'nuxt', 'solid-js', 'preact', 'astro',
];

const PIPELINE_FILES = [
  /^\.github\/workflows\/[^/]+\.ya?ml$/,
  /(^|\/)azure-pipelines[^/]*\.ya?ml$/,
  /^\.gitlab-ci\.ya?ml$/,
  /^\.?(azure-)?pipelines\/.+\.ya?ml$/,
  /^\.azuredevops\/.+\.ya?ml$/,
];

const MARKERS = [
  { role: 'app', matches: (file) => /\.(slnx?|csproj)$/.test(file) || basename(file) === 'go.mod' },
  { role: 'kubernetes', matches: (file) => basename(file) === 'kustomization.yaml' },
  { role: 'bicep', matches: (file) => file.endsWith('.bicep') },
  { role: 'ci', matches: (file) => PIPELINE_FILES.some((pattern) => pattern.test(file)) },
];

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const isRepo = (dir) => existsSync(join(dir, '.git'));

export const childReposOf = async (dir) =>
  (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && isRepo(join(dir, entry.name)))
    .map((entry) => entry.name)
    .sort();

const hasWorkspaceCache = (dir) => existsSync(join(dir, '.toolkit/cache/workspace.md'));

/** The nearest folder at or above dir holding a workspace cache, or undefined. */
export const scannedRootAbove = (dir) => {
  if (hasWorkspaceCache(dir)) return dir;
  const parent = dirname(dir);
  return parent === dir ? undefined : scannedRootAbove(parent);
};

/** The nearest folder at or above cwd with a workspace cache; else cwd when it holds 2+ repos; else { ask: parent }. */
export const workspaceRootOf = async (cwd) => {
  const scanned = scannedRootAbove(cwd);
  if (scanned !== undefined) return { root: scanned };
  if ((await childReposOf(cwd)).length >= 2) return { root: cwd };
  return { ask: dirname(cwd) };
};

/** Tracked and untracked, not ignored, files of a repo. */
export const filesOf = (repo) => git(repo, 'ls-files', '--cached', '--others', '--exclude-standard').split('\n').filter(Boolean);

const isFrontendPackage = async (repo, file) => {
  if (basename(file) !== 'package.json') return false;
  const manifest = JSON.parse(await readFile(join(repo, file), 'utf8'));
  const names = Object.keys({ ...manifest.dependencies, ...manifest.devDependencies });
  return names.some((name) => FRONTEND_PACKAGES.includes(name));
};

const frontendRoleOf = async (repo, files) => {
  for (const file of files) if (await isFrontendPackage(repo, file).catch(() => false)) return ['frontend'];
  return [];
};

const rolesOf = async (repo) => {
  const files = filesOf(repo);
  const marked = MARKERS.filter((marker) => files.some(marker.matches)).map((marker) => marker.role);
  return [...marked, ...(await frontendRoleOf(repo, files))].sort();
};

/** A repo's HEAD commit, or null before its first commit. */
export const headOf = (repo) => {
  try {
    return git(repo, 'rev-parse', 'HEAD');
  } catch {
    return null;
  }
};

const repoFacts = async (root, name) => ({ name, roles: await rolesOf(join(root, name)), head: headOf(join(root, name)) });

const today = () => new Date().toISOString().slice(0, 10);

/** Scans the repos directly under root into `{root}/.toolkit/cache/scan.json`; returns the scan. */
export const scanWorkspace = async (root) => {
  const repos = [];
  for (const name of await childReposOf(root)) repos.push(await repoFacts(root, name));
  const scan = { scanned: today(), repos };
  await mkdir(join(root, '.toolkit/cache'), { recursive: true });
  await writeFile(join(root, '.toolkit/cache/.gitignore'), '*\n');
  await writeFile(join(root, '.toolkit/cache/scan.json'), `${JSON.stringify(scan, null, 2)}\n`);
  return scan;
};
