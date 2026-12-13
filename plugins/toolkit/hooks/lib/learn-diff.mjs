// /toolkit:learn-from-diff's scripted parts (SPEC 5.10): which changed files are worth a question, the next free
// principle ID in a Profile, and the learning log each answer goes to as soon as it is given (a new run resumes
// from it).
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { readTextIfExists } from './files.mjs';

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim();

const LOCK_FILES = new Set([
  'package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'packages.lock.json', 'go.sum', 'Cargo.lock', 'poetry.lock',
  'composer.lock', 'Gemfile.lock', 'bun.lockb',
]);

const GENERATED = [
  /(^|\/)Migrations\//, /\.g\.cs$/, /\.Designer\.cs$/, /ModelSnapshot\.cs$/, /\.generated\./, /_generated\.go$/,
  /\.pb\.go$/, /(^|\/)(dist|rendered)\//,
];

/** A ref is one commit (its own change); a range (`a..b`) is used as given. */
export const rangeOf = (repo, ref = 'HEAD') => {
  const [from, to] = ref.includes('..') ? ref.split(/\.{2,3}/) : [`${ref}~1`, ref];
  const short = (rev) => git(repo, 'rev-parse', '--short', rev || 'HEAD');
  return `${short(from)}..${short(to)}`;
};

const formattingOnly = (repo, range, path) =>
  spawnSync('git', ['diff', '--quiet', '-w', '--ignore-blank-lines', range, '--', path], { cwd: repo }).status === 0;

const skipReasonOf = (repo, range) => (path) => {
  if (LOCK_FILES.has(path.split('/').at(-1))) return 'lock file';
  if (GENERATED.some((pattern) => pattern.test(path))) return 'generated';
  if (formattingOnly(repo, range, path)) return 'formatting only';
  return undefined;
};

/** The range's changed files: kept for themes, or skipped with the reason. */
export const changesOf = (repo, ref) => {
  const range = rangeOf(repo, ref);
  const paths = git(repo, 'diff', '--name-only', range).split('\n').filter(Boolean);
  const reasonOf = skipReasonOf(repo, range);
  const judged = paths.map((path) => ({ path, reason: reasonOf(path) }));
  return {
    range,
    kept: judged.filter((file) => !file.reason).map(({ path }) => ({ path })),
    skipped: judged.filter((file) => file.reason),
  };
};

const markdownFiles = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !join(entry.parentPath, entry.name).includes('/.git/'))
    .map((entry) => join(entry.parentPath, entry.name));
};

const escaped = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** The ID after the highest `### {PREFIX}-NN` heading in the Profile. */
export const nextId = async (dir, prefix) => {
  const heading = new RegExp(`^###\\s+${escaped(prefix)}-(\\d+)\\b`, 'gm');
  const numbers = [0];
  for (const file of await markdownFiles(dir)) {
    for (const match of ((await readTextIfExists(file)) ?? '').matchAll(heading)) numbers.push(Number(match[1]));
  }
  return { id: `${prefix}-${String(Math.max(...numbers) + 1).padStart(2, '0')}` };
};

const LOG = 'learning-log.md';
const LOG_HEADER = '# Learning log\n\nAnswers from /toolkit:learn-from-diff, one per theme, written as each is given.\n';

const entryText = ({ range, theme, outcome, answer }) =>
  `\n## ${range}: ${theme}\n\n- Outcome: ${outcome}\n- Answer: ${answer}\n`;

/** Appends one answered theme to the Profile's learning log. */
export const addLogEntry = async (dir, entry) => {
  const path = join(dir, LOG);
  const prefix = (await readTextIfExists(path)) === undefined ? LOG_HEADER : '';
  await appendFile(path, prefix + entryText(entry));
  return { path };
};

const parsedEntry = (section) => {
  const [, range, theme] = section.match(/^(\S+): (.+)$/m) ?? [];
  const field = (name) => section.match(new RegExp(`^- ${name}: (.*)$`, 'm'))?.[1];
  return { range, theme, outcome: field('Outcome'), answer: field('Answer') };
};

/** The log's entries, only those for `range` when given. */
export const logEntries = async (dir, range) => {
  const text = (await readTextIfExists(join(dir, LOG))) ?? '';
  const entries = text.split(/^## /m).slice(1).map(parsedEntry);
  return { entries: range ? entries.filter((entry) => entry.range === range) : entries };
};
