import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { fittingIndexOf } from './profile-index.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const warnings = [];
  const profiles = await resolveProfiles({ cwd, pluginRoot, isPluginEnabled, warnings });
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  const files = await writeProfileCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  await writeFile(join(cacheDir, 'index.md'), fittingIndexOf(profiles, warnings, files));
  const settings = await settingsOf(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
};
