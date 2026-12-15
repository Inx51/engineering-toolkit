// The ADR log (SPEC 2.8): one flat folder of `NNNN-kebab-slug.md` files per repo, append-only, read forward to
// work out which ADRs are in force. Used by the `adr` skill's script, the ADR prompt hook and the Reviewer.
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export const DEFAULT_FOLDER = 'docs/adr';

const ADR_FILE = /^(\d{4})-[a-z0-9-]+\.md$/;

const adrFiles = async (dir) => {
  try {
    return (await readdir(dir)).filter((name) => ADR_FILE.test(name)).sort();
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw error;
  }
};

const folderOf = (repo, { folder = DEFAULT_FOLDER } = {}) => join(repo, folder);

/** The number after the highest ADR in the folder, four digits. */
export const nextNumber = async (repo, options) => {
  const numbers = (await adrFiles(folderOf(repo, options))).map((name) => Number(name.slice(0, 4)));
  return String(Math.max(0, ...numbers) + 1).padStart(4, '0');
};

const listOf = (value) => value.replace(/^\[|\]$/g, '').split(',').map((item) => item.trim()).filter(Boolean);

/** `key: value` and `key: [a, b]` lines between the `---` fences; a `#` after a space starts a comment. */
const frontMatterOf = (text) => {
  const block = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1] ?? '';
  const fields = {};
  for (const line of block.split('\n')) {
    const match = line.replace(/\s+#.*$/, '').match(/^([a-z_]+):\s*(.*)$/);
    if (match) fields[match[1]] = match[2].trim();
  }
  return fields;
};

/** One ADR file: its id, title, front matter lists and text. */
export const parseAdr = (text, path) => {
  const fields = frontMatterOf(text);
  const heading = text.match(/^# (ADR-\d{4}): (.*)$/m);
  return {
    id: heading?.[1],
    title: heading?.[2].trim(),
    date: fields.date,
    authors: listOf(fields.authors ?? ''),
    tags: listOf(fields.tags ?? ''),
    supersedes: listOf(fields.supersedes ?? ''),
    covers: listOf(fields.covers ?? ''),
    path,
    text,
  };
};

/** Every ADR in the repo's folder, oldest first. */
export const readAdrs = async (repo, options) => {
  const dir = folderOf(repo, options);
  const names = await adrFiles(dir);
  return Promise.all(names.map(async (name) => parseAdr(await readFile(join(dir, name), 'utf8'), join(dir, name))));
};

const inForce = (adrs) => {
  const superseded = new Set(adrs.flatMap((adr) => adr.supersedes));
  return adrs.filter((adr) => !superseded.has(adr.id));
};

/** The ADRs in force, read forward per folder: the repo's own, then those of `also` (the system's IaC repo). */
export const currentAdrs = async (repo, { folder, also = [] } = {}) => {
  const logs = [{ repo, folder }, ...also];
  const perLog = await Promise.all(logs.map(async (log) => inForce(await readAdrs(log.repo, log))));
  return perLog.flat();
};

// NuGet package ids are case-insensitive; npm, Go modules and image names are not.
const comparable = (entry) => (entry.startsWith('nuget:') ? entry.toLowerCase() : entry);

const coverMatches = (cover, entry) => {
  const [wanted, given] = [comparable(cover), comparable(entry)];
  return wanted.endsWith('*') ? given.startsWith(wanted.slice(0, -1)) : given === wanted;
};

/** The first ADR whose `covers` names the entry (`<ecosystem>:<id>`), exactly or by a family's `*`. */
export const coveringAdr = (adrs, entry) => adrs.find((adr) => adr.covers.some((cover) => coverMatches(cover, entry)));

const slugOf = (title) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

const listField = (key, items) => (items?.length ? [`${key}: [${items.join(', ')}]`] : []);

const bullets = (items, prefix = '') => items.map((item) => `- ${prefix}${item}`);

const section = (heading, lines) => (lines.length ? [heading, '', ...lines, ''] : []);

const alternativeLines = (alternative) => section(`### ${alternative.name}`, [
  ...bullets(alternative.pros ?? [], 'Pro: '),
  ...bullets(alternative.cons ?? [], 'Con: '),
  ...bullets(alternative.rejected ? [alternative.rejected] : [], 'Rejected: '),
]);

const bodyOf = (draft) => [
  ...section('## Context', bullets(draft.context)),
  ...section('## Decision', bullets(draft.decision)),
  '## Consequences',
  '',
  ...section('### Positive', bullets(draft.consequences.positive)),
  ...section('### Negative', bullets(draft.consequences.negative)),
  '## Alternatives Considered',
  '',
  ...draft.alternatives.flatMap(alternativeLines),
  ...section('## Implementation Notes', bullets(draft.implementationNotes ?? [])),
  ...section('## References', bullets(draft.references ?? [])),
];

/** The ADR's markdown in the format of SPEC 2.8; empty optional parts are left out. */
export const renderAdr = (id, draft) => [
  '---',
  `date: ${draft.date}`,
  ...listField('authors', draft.authors),
  ...listField('tags', draft.tags),
  ...listField('supersedes', draft.supersedes),
  ...listField('covers', draft.covers),
  '---',
  `# ${id}: ${draft.title}`,
  '',
  ...bodyOf(draft),
].join('\n');

/** The draft as the next ADR: its id, path and markdown, nothing written. */
export const planAdr = async (repo, draft, options) => {
  const number = await nextNumber(repo, options);
  const id = `ADR-${number}`;
  return { id, path: join(folderOf(repo, options), `${number}-${slugOf(draft.title)}.md`), markdown: renderAdr(id, draft) };
};

/** Writes the draft as the next ADR in the folder (created with the first one); returns its id and path. */
export const writeAdr = async (repo, draft, options) => {
  const { id, path, markdown } = await planAdr(repo, draft, options);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, markdown, { flag: 'wx' });
  return { id, path };
};

const git = (repo, ...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' });

const APPEND_ONLY = 'ADRs are append-only; write a new one that supersedes it';
const REQUIRED_FIELDS = ['date', 'authors', 'tags'];
const LEFT_OUT_FIELDS = ['title', 'status', 'superseded_by'];
const REQUIRED_SECTIONS = ['## Context', '## Decision', '## Consequences', '### Positive', '### Negative', '## Alternatives Considered'];

/** The folder's changes in the range; without a range, or with one ref, the working tree against it, untracked included. */
const changesOf = (repo, folder, range) => {
  const tracked = git(repo, 'diff', '--no-renames', '--name-status', range ?? 'HEAD', '--', folder)
    .split('\n').filter(Boolean).map((line) => line.split('\t'));
  const untracked = range?.includes('..') ? [] : git(repo, 'ls-files', '--others', '--exclude-standard', '--', folder)
    .split('\n').filter(Boolean).map((path) => ['A', path]);
  return [...tracked, ...untracked].map(([status, path]) => ({ status: status[0], path }));
};

const headingGaps = (adr, path) => {
  const number = path.split('/').at(-1).slice(0, 4);
  return adr.id === `ADR-${number}` ? [] : [`heading ${adr.id ?? 'ADR-NNNN: <title>'} does not match the file number ${number}`];
};

const fieldGaps = (text) => {
  const fields = frontMatterOf(text);
  return [
    ...REQUIRED_FIELDS.filter((key) => !fields[key]).map((key) => `front matter has no ${key}`),
    ...LEFT_OUT_FIELDS.filter((key) => key in fields).map((key) => `front matter has ${key}, which the format leaves out`),
  ];
};

const hasHeading = (text, heading) => new RegExp(`^${heading}\\s*$`, 'm').test(text);

const sectionGaps = (text) => REQUIRED_SECTIONS.filter((heading) => !hasHeading(text, heading)).map((heading) => `no ${heading} section`);

const alternativesOf = (text) => {
  const part = text.split(/^## Alternatives Considered\s*$/m)[1]?.split(/^## /m)[0] ?? '';
  return part.split(/^### /m).slice(1).map((block) => ({ name: block.split('\n')[0].trim(), body: block }));
};

const PRO_CON = [['Pro', /\bpros?\b/i], ['Con', /\bcons?\b/i]];

const prosAndConsGaps = ({ name, body }) =>
  PRO_CON.filter(([, pattern]) => !pattern.test(body)).map(([label]) => `alternative ${name} has no ${label}`);

const alternativeGaps = (text) => {
  const alternatives = alternativesOf(text);
  const missing = !alternatives.length && hasHeading(text, '## Alternatives Considered');
  return missing ? ['no alternative under ## Alternatives Considered'] : alternatives.flatMap(prosAndConsGaps);
};

/** DEC-03: what a new ADR lacks against the format. */
export const formatGaps = (text, path) => [
  ...headingGaps(parseAdr(text, path), path),
  ...fieldGaps(text),
  ...sectionGaps(text),
  ...alternativeGaps(text),
];

/** The file as the range leaves it: at the range's end commit, or in the working tree for no range or one ref. */
const contentAt = (repo, range, path) => {
  if (!range?.includes('..')) return readFile(join(repo, path), 'utf8');
  const end = range.split(/\.{2,3}/)[1] || 'HEAD';
  return git(repo, 'show', `${end}:${path}`);
};

const findingsOf = (repo, range) => async ({ status, path }) => {
  if (status === 'M') return [{ principle: 'DEC-02', path, problem: `edited: ${APPEND_ONLY}` }];
  if (status === 'D') return [{ principle: 'DEC-02', path, problem: `deleted: ${APPEND_ONLY}` }];
  return formatGaps(await contentAt(repo, range, path), path).map((problem) => ({ principle: 'DEC-03', path, problem }));
};

/** The range's ADR findings: committed ADRs edited or deleted (DEC-02) and new ones' format gaps (DEC-03). */
export const checkAdrs = async (repo, { folder = DEFAULT_FOLDER, range } = {}) => {
  const changes = changesOf(repo, folder, range).filter((change) => ADR_FILE.test(change.path.split('/').at(-1)));
  return { findings: (await Promise.all(changes.map(findingsOf(repo, range)))).flat() };
};
