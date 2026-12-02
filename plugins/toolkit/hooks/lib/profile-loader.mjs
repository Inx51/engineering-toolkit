import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { fittingIndexOf } from './profile-index.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

/** Keeps the cache out of `git status` even where init never committed `.toolkit/.gitignore`. */
const ignoreCache = async (cwd) => {
  await mkdir(join(cwd, '.toolkit/cache'), { recursive: true });
  await writeFile(join(cwd, '.toolkit/cache/.gitignore'), '*\n');
};

const loadRepo = async (cwd, options) => {
  const { pluginRoot } = options;
  await ignoreCache(cwd);
  const warnings = [];
  const profiles = await resolveProfiles({ ...options, cwd, warnings });
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  const files = await writeProfileCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  const index = fittingIndexOf(profiles, warnings, files);
  await writeFile(join(cacheDir, 'index.md'), index);
  const settings = await settingsOf(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
  return index;
};

const isRepo = (dir) => existsSync(join(dir, '.git'));

const repoRootOf = (dir) => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return undefined;
  }
};

const childReposOf = async (dir) =>
  (await readdir(dir, { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && isRepo(join(dir, entry.name)))
    .map((entry) => entry.name)
    .sort();

/**
 * Builds each reachable repo's cache (the repo holding cwd, or every repo directly under it); returns the text to inject.
 * Options: pluginRoot, isPluginEnabled(plugin), toolkitVersion (the installed commit; default 'local').
 */
export const loadProfiles = async ({ cwd, ...given }) => {
  const options = { toolkitVersion: 'local', ...given };
  const repoRoot = repoRootOf(cwd);
  if (repoRoot !== undefined) return loadRepo(repoRoot, options);
  const parts = [];
  for (const name of await childReposOf(cwd)) {
    const index = await loadRepo(join(cwd, name), options);
    parts.push(`## Repo: ${name}\n\n${index}`);
  }
  return parts.join('\n');
};
