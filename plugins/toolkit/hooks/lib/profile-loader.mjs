import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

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
  const profiles = await resolveProfiles({ cwd, pluginRoot, isPluginEnabled, warnings });
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  await writeProfileCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings));
  const settings = await settingsOf(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
};
