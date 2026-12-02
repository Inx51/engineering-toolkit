import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const defaultGroup = async (pluginRoot, isPluginEnabled) => {
  const group = await readJson(join(pluginRoot, 'profiles/default/group.json'));
  return group.profiles.filter((profile) => isPluginEnabled(profile.plugin)).map((profile) => `default/${profile.path}`);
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
  const { name } = await readJson(join(cwd, entry.path, 'profile.json'));
  return [name];
};

const expand = async (entry, { cwd, pluginRoot, isPluginEnabled, warnings }) => {
  if (entry === 'default') return defaultGroup(pluginRoot, isPluginEnabled);
  if (typeof entry === 'string') return [entry];
  return pathProfile(cwd, entry, warnings);
};

const indexOf = (profiles, warnings) =>
  [
    '# Toolkit Profiles',
    '',
    ...warnings.map((warning) => `Warning: ${warning}`),
    'Read in this order:',
    '',
    ...profiles.map((name) => `- ${name}`),
    '',
  ].join('\n');

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const warnings = [];
  const entries = await profileList(cwd);
  const context = { cwd, pluginRoot, isPluginEnabled, warnings };
  const profiles = (await Promise.all(entries.map((entry) => expand(entry, context)))).flat();
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  await mkdir(cacheDir, { recursive: true });
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings));
};
