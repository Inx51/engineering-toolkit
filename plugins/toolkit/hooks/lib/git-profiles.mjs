import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const cloneDirOf = (cwd, { git: url, ref }) => {
  const hash = createHash('sha256').update(`${url}#${ref ?? ''}`).digest('hex').slice(0, 12);
  return join(cwd, '.toolkit/cache/profiles', hash);
};

const clone = (cwd, entry, dir) => {
  git(cwd, 'clone', '--quiet', entry.git, dir);
  if (entry.ref) git(dir, 'checkout', '--quiet', entry.ref);
};

/** Fetches a git Profile into the repo's cache; returns the clone folder and the short SHA checked out. */
export const fetchGitProfile = (cwd, entry) => {
  const dir = cloneDirOf(cwd, entry);
  if (!existsSync(dir)) clone(cwd, entry, dir);
  return { dir, sha: git(dir, 'rev-parse', '--short', 'HEAD') };
};
