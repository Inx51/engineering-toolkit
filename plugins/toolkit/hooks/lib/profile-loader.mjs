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

const pathProfile = async (cwd, entry, warnings) => {
  if (isAbsolute(entry.path)) {
    warnings.push(`Profile path ${entry.path} skipped: entries must be relative to the repo root, never absolute.`);
    return [];
  }
  const dir = join(cwd, entry.path);
  const { name } = await readJson(join(dir, 'profile.json'));
  return [{ name, dir }];
};

const expand = async (entry, { cwd, pluginRoot, isPluginEnabled, warnings }) => {
  if (entry === 'default') return defaultGroup(pluginRoot, isPluginEnabled);
  if (typeof entry === 'string') return [defaultStack(pluginRoot, entry.slice('default/'.length))];
  return pathProfile(cwd, entry, warnings);
};

const headerOf = (profile) => `<!-- Profile: ${profile.name} (${profile.source}) -->\n`;

const areaFilesOf = async (profile) => {
  const files = await readdir(profile.dir);
  return files.filter((file) => file.endsWith('.md') && file !== 'PROFILE.md');
};

const cacheAreas = async (profile, cacheDir) => {
  if (!profile.stack) return;
  const stackDir = join(cacheDir, profile.stack);
  await mkdir(stackDir, { recursive: true });
  for (const file of await areaFilesOf(profile)) {
    const content = await readFile(join(profile.dir, file), 'utf8');
    await writeFile(join(stackDir, file), headerOf(profile) + content);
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
  for (const profile of profiles) await cacheAreas(profile, cacheDir);
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings));
};
