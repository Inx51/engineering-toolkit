import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const defaultStack = (pluginRoot, { path, areas }) => ({
  name: `default/${path}`,
  source: 'toolkit@local',
  dir: join(pluginRoot, 'profiles/default', path),
  stack: path,
  areas: areas ?? true,
});

const defaultStacks = async (pluginRoot) =>
  (await readJson(join(pluginRoot, 'profiles/default/group.json'))).profiles;

const defaultGroup = async (pluginRoot, isPluginEnabled) =>
  (await defaultStacks(pluginRoot))
    .filter((stack) => isPluginEnabled(stack.plugin))
    .map((stack) => defaultStack(pluginRoot, stack));

const singleDefaultStack = async (pluginRoot, entry) => {
  const path = entry.slice('default/'.length);
  const stack = (await defaultStacks(pluginRoot)).find((candidate) => candidate.path === path);
  return [defaultStack(pluginRoot, stack)];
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
  if (typeof entry === 'string') return singleDefaultStack(pluginRoot, entry);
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

const notStackFiles = new Set(['learning-log.md']);

const stackWideFilesOf = async (profile) => {
  if (profile.stack) return [{ stack: profile.stack, path: join(profile.dir, 'PROFILE.md') }];
  const stackFiles = (await markdownIn(profile.dir)).filter((file) => !notStackFiles.has(file.name));
  return stackFiles.map((file) => ({
    stack: file.name.slice(0, -'.md'.length),
    path: join(profile.dir, file.name),
  }));
};

const wholeStackPartOf = async (profile) => {
  const others = (await markdownIn(profile.dir)).map((file) => file.name).sort();
  const texts = await Promise.all(['PROFILE.md', ...others].map((name) => readFile(join(profile.dir, name), 'utf8')));
  return [{ target: `${profile.stack}.md`, text: headerOf(profile) + texts.join('\n') }];
};

const projectPartsOf = async (profile) => {
  if (profile.stack) return [];
  try {
    const content = await readFile(join(profile.dir, 'PROFILE.md'), 'utf8');
    return [{ target: 'project.md', text: headerOf(profile) + content }];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

const areaPartsOf = async (profile) => {
  if (profile.areas === false) return wholeStackPartOf(profile);
  const parts = await projectPartsOf(profile);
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

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

const cacheTarget = (target, wholeStacks) => {
  const [stack] = target.split(/[\\/]/);
  return wholeStacks.has(stack) ? `${stack}.md` : target;
};

const writeCache = async (profiles, cacheDir, wholeStacks) => {
  const files = new Map();
  for (const profile of profiles) {
    for (const part of await areaPartsOf(profile)) {
      const target = cacheTarget(part.target, wholeStacks);
      files.set(target, (files.get(target) ?? '') + part.text);
    }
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
  await writeCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings));
};
