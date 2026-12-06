// The mechanical part of toolkit:review (SPEC 5.9, 6.8): what to review, and `.toolkit/cache/review.json`
// (the last reviewed commit and the push-reminder choice).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const EMPTY_TREE = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const TRUNKS = ['main', 'master'];

export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe' }).trim();

const tryGit = (cwd, ...args) => {
  try {
    return git(cwd, ...args);
  } catch {
    return undefined;
  }
};

export const repoRootOf = (cwd) => git(cwd, 'rev-parse', '--show-toplevel');

const statePath = (repo) => join(repo, '.toolkit/cache/review.json');

export const reviewStateOf = async (repo) => {
  try {
    return JSON.parse(await readFile(statePath(repo), 'utf8'));
  } catch {
    return {};
  }
};

const saveState = async (repo, change) => {
  const state = { ...(await reviewStateOf(repo)), ...change };
  await mkdir(join(repo, '.toolkit/cache'), { recursive: true });
  await writeFile(statePath(repo), `${JSON.stringify(state, null, 2)}\n`);
};

export const markReviewed = (repo) => saveState(repo, { reviewed: git(repo, 'rev-parse', 'HEAD') });

export const setReminder = (repo, on) => saveState(repo, { reminder: on });

const reminderOf = (state) => (state.reminder === undefined ? 'ask' : state.reminder ? 'on' : 'off');

/** Commits on HEAD that no remote has yet, oldest first. */
export const unpushedCommits = (repo) => git(repo, 'rev-list', '--reverse', 'HEAD', '--not', '--remotes').split('\n').filter(Boolean);

const parentOf = (repo, commit) => tryGit(repo, 'rev-parse', '--verify', '--quiet', `${commit}~1`) ?? EMPTY_TREE;

const hasUncommitted = (repo) => git(repo, 'status', '--porcelain', '--untracked-files=no') !== '';

const trunkOf = (repo) => TRUNKS.find((name) => tryGit(repo, 'rev-parse', '--verify', '--quiet', name) !== undefined);

const trunkBase = (repo) => {
  const unpushed = unpushedCommits(repo);
  if (unpushed.length > 0) return parentOf(repo, unpushed[0]);
  return hasUncommitted(repo) ? git(repo, 'rev-parse', 'HEAD') : parentOf(repo, 'HEAD');
};

const defaultBase = (repo) => {
  const branch = git(repo, 'branch', '--show-current');
  const trunk = trunkOf(repo);
  if (TRUNKS.includes(branch) || trunk === undefined) return trunkBase(repo);
  return git(repo, 'merge-base', 'HEAD', trunk);
};

const diffTarget = (repo, base) => {
  const uncommitted = hasUncommitted(repo);
  return { base, uncommitted, diff: uncommitted ? `git diff ${base}` : `git diff ${base} HEAD` };
};

const targetOf = (repo, argument) => {
  if (argument === undefined) return diffTarget(repo, defaultBase(repo));
  if (existsSync(join(repo, argument))) return { paths: [argument] };
  return diffTarget(repo, git(repo, 'rev-parse', '--verify', argument));
};

/** What /toolkit:review looks at (argument: a ref or a path), plus the review state. */
export const reviewTarget = async (repo, argument) => {
  const state = await reviewStateOf(repo);
  return { ...targetOf(repo, argument), reviewed: state.reviewed, reminder: reminderOf(state) };
};
