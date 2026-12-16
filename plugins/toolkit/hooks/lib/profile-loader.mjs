import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { fittingIndexOf } from './profile-index.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';
import { workspaceContextOf } from './workspace-context.mjs';
import { childReposOf } from './workspace-scan.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

/** Keeps the cache out of `git status` even where init never committed `.toolkit/.gitignore`. */
const ignoreCache = async (cwd) => {
  await mkdir(join(cwd, '.toolkit/cache'), { recursive: true });
  await writeFile(join(cwd, '.toolkit/cache/.gitignore'), '*\n');
};

const markdownIn = async (dir) => {
  const names = (await readdir(dir, { recursive: true }).catch(() => [])).filter((name) => name.endsWith('.md') && !name.endsWith('README.md'));
  return Promise.all(names.map((name) => readFile(join(dir, name), 'utf8')));
};

const retires = async (profiles, id) => {
  const texts = (await Promise.all(profiles.map((profile) => markdownIn(profile.dir)))).flat();
  return texts.some((text) => new RegExp(`^Retires ${id}:`, 'm').test(text));
};

/** A retired DEC-01 turns the ADR prompt off (SPEC 2.8): the Profile line, not the settings, is what users write. */
const settingsFor = async (profiles) => {
  const settings = await settingsOf(profiles);
  if (settings.adr_prompt && (await retires(profiles, 'DEC-01'))) settings.adr_prompt.enabled = false;
  return settings;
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
  const settings = await settingsFor(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
  return index;
};

const repoRootOf = (dir) => {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dir, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return undefined;
  }
};

/**
 * Builds each reachable repo's cache (the repo holding cwd, or every repo directly under it); returns the text to inject.
 * Options: pluginRoot, isPluginEnabled(plugin), toolkitVersion (the installed commit; default 'local').
 */
export const loadProfiles = async ({ cwd, ...given }) => {
  const repos = await loadRepos(cwd, { toolkitVersion: 'local', ...given });
  return [repos, await workspaceContextOf(cwd)].filter(Boolean).join('\n');
};

const loadRepos = async (cwd, options) => {
  const repoRoot = repoRootOf(cwd);
  if (repoRoot !== undefined) return loadRepo(repoRoot, options);
  const parts = [];
  for (const name of await childReposOf(cwd)) {
    const index = await loadRepo(join(cwd, name), options);
    parts.push(`## Repo: ${name}\n\n${index}`);
  }
  return parts.join('\n');
};
