// The Profiles a repo lists, as edit targets (SPEC 5.10, 5.11): where each lives on this machine, its name and
// prefix, and whether it can be edited here. A Profile is editable only where it can be committed: the project
// Profile in this repo, a shared Profile in a local clone the user names, `default` in the toolkit clone
// (`userConfig.default_profile_clone`). The loader's cache clones are pinned copies, never edited.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { readTextIfExists } from './files.mjs';

const DEFAULT_DIR = 'plugins/toolkit/profiles/default';

/** A repo's Profile list entries; no list means `default` alone. */
export const listedEntries = async (repo) => {
  const list = await readTextIfExists(join(repo, '.toolkit/profiles.json'));
  return list === undefined ? ['default'] : JSON.parse(list).profiles;
};

const metaOf = async (dir) => JSON.parse((await readTextIfExists(join(dir, 'profile.json'))) ?? '{}');

const located = async (kind, dir, fallbackName) => {
  const { name, prefix } = await metaOf(dir);
  return { name: name ?? fallbackName, kind, editable: true, dir, ...(prefix ? { prefix } : {}) };
};

const defaultTarget = (entry, defaultClone) => {
  const dir = defaultClone ? join(defaultClone, DEFAULT_DIR) : undefined;
  if (dir && existsSync(dir)) return { name: entry, kind: 'default', editable: true, dir };
  return {
    name: entry,
    kind: 'default',
    editable: false,
    reason: 'the Default Profiles are edited in a local clone of the toolkit repo: set userConfig.default_profile_clone to its path',
  };
};

const gitTarget = (entry, clones) => {
  const dir = clones[entry.git];
  if (dir) return located('git', dir, entry.git);
  return { name: entry.git, kind: 'git', editable: false, reason: `no local clone of ${entry.git} named: clone it and give its path` };
};

const targetOf = (repo, { clones, defaultClone }) => (entry) => {
  if (typeof entry === 'string') return defaultTarget(entry, defaultClone);
  if (entry.git) return gitTarget(entry, clones);
  return located('path', resolve(repo, entry.path), entry.path);
};

/** Each listed Profile as a target, in list order (most specific last). `clones`: git URL → local clone. */
export const profileTargets = async (repo, options) => Promise.all((await listedEntries(repo)).map(targetOf(repo, options)));
