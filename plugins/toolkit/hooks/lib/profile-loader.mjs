import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { writeProfileCache } from './profile-cache.mjs';
import { defaultStacks, resolveProfiles } from './profile-list.mjs';
import { settingsOf } from './settings-merge.mjs';

const wholeStacksOf = async (pluginRoot) =>
  new Set((await defaultStacks(pluginRoot)).filter((stack) => stack.areas === false).map((stack) => stack.path));

const indexLimit = 10000;

const principlesIn = (text) =>
  [...text.matchAll(/^### ([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+) (.+)$/gm)].map(([, id, title]) => ({ id, title }));

const withTitles = (target, principles) => [target, ...principles.map(({ id, title }) => `- ${id} ${title}`), ''];

const idsOnly = (target, principles) =>
  principles.length === 0 ? [target] : [`${target}: ${principles.map(({ id }) => id).join(', ')}`];

const indexOf = (profiles, warnings, files, fileLines) =>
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
    ...[...files.keys()].sort().flatMap((target) => fileLines(target, principlesIn(files.get(target)))),
    '',
  ].join('\n');

const fittingIndexOf = (profiles, warnings, files) => {
  const index = indexOf(profiles, warnings, files, withTitles);
  return index.length <= indexLimit ? index : indexOf(profiles, warnings, files, idsOnly);
};

export const loadProfiles = async ({ cwd, pluginRoot, isPluginEnabled }) => {
  const warnings = [];
  const profiles = await resolveProfiles({ cwd, pluginRoot, isPluginEnabled, warnings });
  const cacheDir = join(cwd, '.toolkit/cache/profile');
  const files = await writeProfileCache(profiles, cacheDir, await wholeStacksOf(pluginRoot));
  await writeFile(join(cacheDir, 'index.md'), fittingIndexOf(profiles, warnings, files));
  const settings = await settingsOf(profiles);
  await writeFile(join(cwd, '.toolkit/cache/settings.json'), `${JSON.stringify(settings, null, 2)}\n`);
};
