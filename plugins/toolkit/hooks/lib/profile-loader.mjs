import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

const principlesIn = (text) => [...text.matchAll(/^### ([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+) (.+)$/gm)].map(([, id, title]) => `- ${id} ${title}`);

const fileBlocksOf = (files) =>
  [...files.keys()].sort().flatMap((target) => [target, ...principlesIn(files.get(target)), '']);

const indexOf = (profiles, warnings, files) =>
  [
    '# Toolkit Profiles',
    '',
    ...warnings.map((warning) => `Warning: ${warning}`),
    'Read in this order:',
    '',
    ...profiles.map((profile) => `- ${profile.name}`),
    '',
    'Cache files in `.toolkit/cache/profile/`, with their principles:',
    '',
    ...fileBlocksOf(files),
  ].join('\n');

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const warnings = [];
  const profiles = await resolveProfiles({ cwd, pluginRoot, isPluginEnabled, warnings });
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  const files = await writeProfileCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  await writeFile(join(cacheDir, 'index.md'), indexOf(profiles, warnings, files));
  const settings = await settingsOf(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
};
