import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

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

const expand = async (entry, pluginRoot, isPluginEnabled) =>
  entry === 'default' ? defaultGroup(pluginRoot, isPluginEnabled) : [entry];

const indexOf = (profiles) => ['# Toolkit Profiles', '', 'Read in this order:', '', ...profiles.map((name) => `- ${name}`), ''].join('\n');

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const entries = await profileList(cwd);
  const profiles = (await Promise.all(entries.map((entry) => expand(entry, pluginRoot, isPluginEnabled)))).flat();
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  await mkdir(cacheDir, { recursive: true });
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles));
};
