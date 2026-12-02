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

const fileOnly = (target) => [target];

/** The index at the most detail that fits the limit: titles, then IDs only, then the file list. */
export const fittingIndexOf = (profiles, warnings, files) => {
  for (const fileLines of [withTitles, idsOnly]) {
    const index = indexOf(profiles, warnings, files, fileLines);
    if (index.length <= indexLimit) return index;
  }
  return indexOf(profiles, warnings, files, fileOnly);
};
