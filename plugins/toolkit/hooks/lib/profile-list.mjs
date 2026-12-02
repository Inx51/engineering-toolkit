import { execFileSync } from 'node:child_process';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { readJson, readTextIfExists } from './files.mjs';
import { fetchGitProfile } from './git-profiles.mjs';

export const defaultStacks = async (pluginRoot) =>
  (await readJson(join(pluginRoot, 'profiles/default/group.json'))).profiles;

const defaultStack = (pluginRoot, { path, areas }) => ({
  name: `default/${path}`,
  source: 'toolkit@local',
  dir: join(pluginRoot, 'profiles/default', path),
  stack: path,
  areas: areas ?? true,
});

const defaultGroup = async (pluginRoot, isPluginEnabled) =>
  (await defaultStacks(pluginRoot))
    .filter((stack) => isPluginEnabled(stack.plugin))
    .map((stack) => defaultStack(pluginRoot, stack));

const singleDefaultStack = async (pluginRoot, entry) => {
  const path = entry.slice('default/'.length);
  const stack = (await defaultStacks(pluginRoot)).find((candidate) => candidate.path === path);
  return [defaultStack(pluginRoot, stack)];
};

const entriesOf = async (cwd) => {
  const list = await readTextIfExists(join(cwd, '.toolkit/profiles.json'));
  return list === undefined ? ['default'] : JSON.parse(list).profiles;
};

const headOf = (cwd) => {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return 'uncommitted';
  }
};

const isInside = (base, path) => {
  const rel = relative(base, resolve(base, path));
  return !rel.startsWith('..') && !isAbsolute(rel);
};

/** The Profile folder `path` names inside `base`, or undefined (with a warning) when it leaves `base`. */
const confined = (base, path, warnings) => {
  if (isInside(base, path)) return join(base, path);
  warnings.push(`Profile path ${path} skipped: it points outside its repo.`);
  return undefined;
};

const pathProfile = async (cwd, entry, warnings) => {
  if (isAbsolute(entry.path)) {
    warnings.push(`Profile path ${entry.path} skipped: entries must be relative to the repo root, never absolute.`);
    return [];
  }
  const dir = confined(cwd, entry.path, warnings);
  if (dir === undefined) return [];
  const { name } = await readJson(join(dir, 'profile.json'));
  return [{ name, source: `repo@${headOf(cwd)}`, dir }];
};

const gitProfile = async (cwd, entry, warnings) => {
  const fetched = fetchGitProfile(cwd, entry, warnings);
  if (fetched === undefined) return [];
  const { dir: clone, sha } = fetched;
  const dir = confined(clone, entry.path ?? '', warnings);
  if (dir === undefined) return [];
  const { name } = await readJson(join(dir, 'profile.json'));
  return [{ name, source: `${entry.git}@${sha}`, dir }];
};

const expand = async (entry, { cwd, pluginRoot, isPluginEnabled, warnings }) => {
  if (entry === 'default') return defaultGroup(pluginRoot, isPluginEnabled);
  if (typeof entry === 'string') return singleDefaultStack(pluginRoot, entry);
  if (entry.git) return gitProfile(cwd, entry, warnings);
  return pathProfile(cwd, entry, warnings);
};

/** The repo's Profiles in reading order, each { name, source, dir, stack?, areas? }; problems go into warnings. */
export const resolveProfiles = async ({ cwd, pluginRoot, isPluginEnabled, warnings }) => {
  const context = { cwd, pluginRoot, isPluginEnabled, warnings };
  const entries = await entriesOf(cwd);
  return (await Promise.all(entries.map((entry) => expand(entry, context)))).flat();
};
