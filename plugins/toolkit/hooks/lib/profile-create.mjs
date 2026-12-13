// /toolkit:create-profile's scripted parts (SPEC 5.11): scaffold a shared Profile under a prefix nobody else uses,
// and list it in a repo's `.toolkit/profiles.json` after `default` and before the project Profile.
import { existsSync } from 'node:fs';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readTextIfExists } from './files.mjs';
import { applied, changeOf } from './init-write.mjs';
import { profileTargets } from './profile-targets.mjs';

const DEFAULT_PROFILES = fileURLToPath(new URL('../../profiles/default/', import.meta.url));
const PROJECT_PROFILE = '.toolkit/profile';
const PREFIX = /^[A-Z][A-Z0-9]*(-[A-Z0-9]+)*$/;

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

const defaultPrefixes = async () => {
  const prefixes = new Set();
  for (const entry of await readdir(DEFAULT_PROFILES, { recursive: true })) {
    if (!entry.endsWith('.md')) continue;
    const text = await readTextIfExists(join(DEFAULT_PROFILES, entry));
    for (const match of text.matchAll(/^###\s+([A-Z][A-Z0-9-]*?)-\d+\b/gm)) prefixes.add(match[1]);
  }
  return prefixes;
};

const prefixError = async (prefix, repo) => {
  if (!PREFIX.test(prefix)) return `prefix ${prefix} is not upper-case letters and digits (e.g. ACME or ACME-K8S): give another`;
  if ((await defaultPrefixes()).has(prefix)) return `prefix ${prefix} is used by the default Profiles: give another`;
  const listed = repo ? (await profileTargets(repo, { clones: {} })).find((target) => target.prefix === prefix) : undefined;
  return listed ? `prefix ${prefix} is used by ${listed.name}, listed in this repo: give another` : undefined;
};

const PROSE = (name) =>
  `# ${name}\n\nPrinciples that hold across this Profile's repos, written as \`### {PREFIX}-NN Title\` under the file of their stack and area (e.g. \`dotnet/web.md\`), or here when they have no stack.\n`;

/** profile.json, PROFILE.md and an empty settings.json in `dir`, written unless `dryRun`; refuses a used prefix or an existing Profile. */
export const createProfile = async (dir, name, givenPrefix, { repo, dryRun = false } = {}) => {
  const prefix = givenPrefix.toUpperCase();
  const error = await prefixError(prefix, repo);
  if (error) return { error };
  if (existsSync(join(dir, 'profile.json'))) return { error: `${dir} already holds a Profile` };
  const files = { 'profile.json': json({ name, prefix }), 'PROFILE.md': PROSE(name), 'settings.json': json({}) };
  const changes = await Promise.all(Object.entries(files).map(([file, content]) => changeOf(dir, file, () => content)));
  return { changes: await applied(dir, changes, dryRun) };
};

const sameEntry = (a, b) => (typeof a === 'string' ? a === b : (a.git ?? a.path) === (b.git ?? b.path));

const withEntry = (entry) => (current) => {
  const list = current === undefined ? { profiles: ['default'] } : JSON.parse(current);
  if (list.profiles.some((listed) => sameEntry(listed, entry))) return current;
  const project = list.profiles.findIndex((listed) => listed?.path === PROJECT_PROFILE);
  const at = project < 0 ? list.profiles.length : project;
  return json({ ...list, profiles: [...list.profiles.slice(0, at), entry, ...list.profiles.slice(at)] });
};

/** Lists a shared Profile in the repo, before the project Profile; with `dryRun` nothing is written. */
export const addToList = async (repo, entry, { dryRun = false } = {}) =>
  applied(repo, [await changeOf(repo, '.toolkit/profiles.json', withEntry(entry))], dryRun);
