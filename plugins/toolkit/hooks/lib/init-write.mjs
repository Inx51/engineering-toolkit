// /toolkit:init's writes (SPEC 5.12): the Profile list, the project Profile (answers in `settings.json` for
// scripts, mirrored as prose in `PROFILE.md` for the model, SPEC 2.3) and `.toolkit/.gitignore`. Every change is
// returned with its status and, for an update, a diff, so the skill can show it before a real write.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { readTextIfExists } from './files.mjs';
import { labelOf } from './init-questions.mjs';

const PROJECT_PROFILE = '.toolkit/profile';
const BLOCK_START = '<!-- init:answers (written by /toolkit:init from settings.json `answers`; change them there or re-run init) -->';
const BLOCK_END = '<!-- /init:answers -->';

const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

const parsedOr = (text, fallback) => (text === undefined ? fallback : JSON.parse(text));

/** Recorded answers only: a null answer is "decide later", left for the skill that first needs it. */
const decided = (answers) => Object.fromEntries(Object.entries(answers).filter(([, value]) => value !== null));

const listsProjectProfile = (entries) => entries.some((entry) => entry?.path === PROJECT_PROFILE);

const profileList = (current) => {
  const list = parsedOr(current, { profiles: ['default'] });
  if (listsProjectProfile(list.profiles)) return current;
  return json({ ...list, profiles: [...list.profiles, { path: PROJECT_PROFILE }] });
};

const gitignore = (current) => {
  if (current === undefined) return 'cache/\n';
  if (current.split('\n').includes('cache/')) return current;
  return `${current.replace(/\n?$/, '\n')}cache/\n`;
};

const settings = (answers) => (current) => {
  const existing = parsedOr(current, {});
  const merged = { ...existing, answers: { ...existing.answers, ...decided(answers) } };
  return current !== undefined && json(existing) === json(merged) ? current : json(merged);
};

const shown = (value) => (Array.isArray(value) ? value.join(', ') : String(value));

const answersBlock = (answers, heading) =>
  [BLOCK_START, `## ${heading}`, '', ...Object.entries(answers).map(([id, value]) => `- **${labelOf(id)}**: ${shown(value)}`), BLOCK_END, ''].join('\n');

const prose = (answers, heading) => (current) => {
  const block = answersBlock(answers, heading);
  if (current === undefined) return block;
  const start = current.indexOf(BLOCK_START);
  if (start < 0) return `${current.replace(/\n?$/, '\n')}\n${block}`;
  const end = current.indexOf(BLOCK_END, start) + BLOCK_END.length + 1;
  return `${current.slice(0, start)}${block}${current.slice(end)}`;
};

/** Lines removed (`-`) and added (`+`) between the common start and end of two texts. */
export const diffOf = (before, after) => {
  const old = before.split('\n');
  const next = after.split('\n');
  let head = 0;
  while (head < old.length && old[head] === next[head]) head += 1;
  let tail = 0;
  while (tail < old.length - head && old.at(-1 - tail) === next.at(-1 - tail)) tail += 1;
  const removed = old.slice(head, old.length - tail).map((line) => `-${line}`);
  const added = next.slice(head, next.length - tail).map((line) => `+${line}`);
  return [...removed, ...added].join('\n');
};

/** A file's change from `build(current text)`: create, update (with its diff) or unchanged. */
export const changeOf = async (repo, path, build) => {
  const current = await readTextIfExists(join(repo, path));
  const content = build(current);
  if (current === undefined) return { path, status: 'create', content };
  if (current === content) return { path, status: 'unchanged' };
  return { path, status: 'update', diff: diffOf(current, content), content };
};

/** The changes init's answers make; with `dryRun` nothing is written. */
export const writeInit = async (repo, { profile, answers }, { dryRun = false } = {}) => {
  const recorded = decided(answers);
  const changes = [
    await changeOf(repo, '.toolkit/profiles.json', profileList),
    await changeOf(repo, '.toolkit/.gitignore', gitignore),
    await changeOf(repo, `${PROJECT_PROFILE}/profile.json`, (current) => current ?? json(profile)),
    ...(await answerChanges(repo, `${PROJECT_PROFILE}/`, recorded)),
  ];
  return applied(repo, changes, dryRun);
};

/** Writes the changes unless `dryRun`; returns them without their content. */
export const applied = async (repo, changes, dryRun) => {
  if (!dryRun) for (const change of changes.filter((c) => c.content !== undefined)) await save(repo, change);
  return changes.map(({ content, ...change }) => change);
};

// PROFILE.md mirrors every recorded answer, the ones from earlier runs included.
const allAnswers = async (profileDir, answers) => {
  const current = parsedOr(await readTextIfExists(join(profileDir, 'settings.json')), {});
  return { ...current.answers, ...answers };
};

/** A Profile's answer changes: `settings.json` `answers` and the prose block in `PROFILE.md`, for `{base}/{dir}`. */
export const answerChanges = async (base, dir, answers, heading = 'Project answers') => {
  const recorded = decided(answers);
  return [
    await changeOf(base, `${dir}settings.json`, settings(recorded)),
    await changeOf(base, `${dir}PROFILE.md`, prose(await allAnswers(join(base, dir), recorded), heading)),
  ];
};

const save = async (repo, { path, content }) => {
  await mkdir(dirname(join(repo, path)), { recursive: true });
  await writeFile(join(repo, path), content);
};

/** Answers the repo's Profiles already hold: the merged cache (shared Profiles too), then the project Profile. */
export const recordedAnswers = async (repo) => {
  const cached = parsedOr(await readTextIfExists(join(repo, '.toolkit/cache/settings.json')), {});
  const project = parsedOr(await readTextIfExists(join(repo, PROJECT_PROFILE, 'settings.json')), {});
  return { ...cached.answers, ...project.answers };
};
