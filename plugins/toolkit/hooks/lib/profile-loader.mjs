import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));

const defaultGroup = async (pluginRoot, isPluginEnabled) => {
  const group = await readJson(join(pluginRoot, 'profiles/default/group.json'));
  return group.profiles.filter((profile) => isPluginEnabled(profile.plugin)).map((profile) => `default/${profile.path}`);
};

const indexOf = (profiles) => ['# Toolkit Profiles', '', 'Read in this order:', '', ...profiles.map((name) => `- ${name}`), ''].join('\n');

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const profiles = await defaultGroup(pluginRoot, isPluginEnabled);
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  await mkdir(cacheDir, { recursive: true });
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles));
};
