import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const defaultStack = (pluginRoot, stack) => ({
  name: `default/${stack}`,
  source: 'toolkit@local',
  dir: join(pluginRoot, 'profiles/default', stack),
  stack,
});

const defaultGroup = async (pluginRoot, isPluginEnabled) => {
  const group = await readJson(join(pluginRoot, 'profiles/default/group.json'));
  return group.profiles
    .filter((profile) => isPluginEnabled(profile.plugin))
    .map((profile) => defaultStack(pluginRoot, profile.path));
};

const profileList = async (cwd) => {
  try {
    return (await readJson(join(cwd, '.toolkit/profiles.json'))).profiles;
  } catch (error) {
    if (error.code === 'ENOENT') return ['default'];
    throw error;
  }
};

const headOf = (cwd) => {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return 'uncommitted';
  }
};

const pathProfile = async (cwd, entry, warnings) => {
  if (isAbsolute(entry.path)) {
    warnings.push(`Profile path ${entry.path} skipped: entries must be relative to the repo root, never absolute.`);
    return [];
  }
  const dir = join(cwd, entry.path);
  const { name } = await readJson(join(dir, 'profile.json'));
  return [{ name, source: `repo@${headOf(cwd)}`, dir }];
};

const expand = async (entry, { cwd, pluginRoot, isPluginEnabled, warnings }) => {
  if (entry === 'default') return defaultGroup(pluginRoot, isPluginEnabled);
  if (typeof entry === 'string') return [defaultStack(pluginRoot, entry.slice('default/'.length))];
  return pathProfile(cwd, entry, warnings);
};

const headerOf = (profile) => `<!-- Profile: ${profile.name} (${profile.source}) -->\n`;

const markdownIn = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'PROFILE.md');
};

const stackDirsOf = async (profile) => {
  if (profile.stack) return [{ stack: profile.stack, dir: profile.dir }];
  const entries = await readdir(profile.dir, { withFileTypes: true });
  return entries.filter((entry) => entry.isDirectory()).map((entry) => ({ stack: entry.name, dir: join(profile.dir, entry.name) }));
};

const stackWideFilesOf = async (profile) => {
  if (profile.stack) return [{ stack: profile.stack, path: join(profile.dir, 'PROFILE.md') }];
  return (await markdownIn(profile.dir)).map((file) => ({
    stack: file.name.slice(0, -'.md'.length),
    path: join(profile.dir, file.name),
  }));
};

const areaPartsOf = async (profile) => {
  const parts = [];
  for (const { stack, path } of await stackWideFilesOf(profile)) {
    const content = await readFile(path, 'utf8');
    parts.push({ target: join(stack, 'general.md'), text: headerOf(profile) + content });
  }
  for (const { stack, dir } of await stackDirsOf(profile)) {
    for (const file of await markdownIn(dir)) {
      const content = await readFile(join(dir, file.name), 'utf8');
      parts.push({ target: join(stack, file.name), text: headerOf(profile) + content });
    }
  }
  return parts;
};

const writeCache = async (profiles, cacheDir) => {
  const files = new Map();
  for (const profile of profiles) {
    for (const { target, text } of await areaPartsOf(profile)) files.set(target, (files.get(target) ?? '') + text);
  }
  for (const [target, text] of files) {
    await mkdir(join(cacheDir, target, '..'), { recursive: true });
    await writeFile(join(cacheDir, target), text);
  }
};

const indexOf = (profiles, warnings) =>
  [
    '# Toolkit Profiles',
    '',
    ...warnings.map((warning) => `Warning: ${warning}`),
    'Read in this order:',
    '',
    ...profiles.map((profile) => `- ${profile.name}`),
    '',
  ].join('\n');

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const warnings = [];
  const entries = await profileList(cwd);
  const context = { cwd, pluginRoot, isPluginEnabled, warnings };
  const profiles = (await Promise.all(entries.map((entry) => expand(entry, context)))).flat();
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  await mkdir(cacheDir, { recursive: true });
  await writeCache(profiles, cacheDir);
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings));
};
