import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const shortHeadOf = (dir) => git(dir, 'rev-parse', '--short', 'HEAD');

const cloneDirOf = (cwd, { git: url, ref }) => {
  const hash = createHash('sha256').update(`${url}#${ref ?? ''}`).digest('hex').slice(0, 12);
  return join(cwd, '.toolkit/cache/profiles', hash);
};

const clone = (cwd, entry, dir) => {
  git(cwd, 'clone', '--quiet', '--', entry.git, dir);
  if (entry.ref) git(dir, 'checkout', '--quiet', entry.ref);
};

const tryClone = (cwd, entry, dir, warnings) => {
  try {
    clone(cwd, entry, dir);
    return true;
  } catch {
    rmSync(dir, { recursive: true, force: true });
    const ref = entry.ref ? `, or ref ${entry.ref} missing` : '';
    warnings.push(`Profile ${entry.git} unreachable${ref}; never fetched: skipped.`);
    return false;
  }
};

/** The commit `ref` (or the default branch) points at upstream; undefined for a SHA, which never moves. */
const upstreamCommitOf = (dir, { git: url, ref }) => {
  const lines = git(dir, 'ls-remote', url, ref ?? 'HEAD', `${ref ?? 'HEAD'}^{}`).split('\n').filter(Boolean);
  const peeled = lines.find((line) => line.endsWith('^{}')) ?? lines[0];
  return peeled?.split('\t')[0];
};

const followMovedRef = (entry, dir, warnings) => {
  let upstream;
  try {
    upstream = upstreamCommitOf(dir, entry);
  } catch {
    warnings.push(`Profile ${entry.git} unreachable: using the copy fetched at ${shortHeadOf(dir)}.`);
    return;
  }
  if (upstream === undefined || upstream === git(dir, 'rev-parse', 'HEAD')) return;
  git(dir, 'fetch', '--quiet', '--tags', 'origin');
  git(dir, 'checkout', '--quiet', '--detach', upstream);
};

/** A committed list must never smuggle options into git (e.g. `--upload-pack=<command>`). */
const isSafe = (entry, warnings) => {
  const unsafe = [['url', entry.git], ['ref', entry.ref]].filter(([, value]) => value?.startsWith('-'));
  for (const [what, value] of unsafe) warnings.push(`Profile ${what} ${value} skipped: it must not start with "-".`);
  return unsafe.length === 0;
};

/** Fetches a git Profile into the repo's cache; returns the clone folder and the short SHA checked out, or undefined when it can't be had. */
export const fetchGitProfile = (cwd, entry, warnings) => {
  if (!isSafe(entry, warnings)) return undefined;
  const dir = cloneDirOf(cwd, entry);
  if (existsSync(dir)) followMovedRef(entry, dir, warnings);
  else if (!tryClone(cwd, entry, dir, warnings)) return undefined;
  return { dir, sha: shortHeadOf(dir) };
};
