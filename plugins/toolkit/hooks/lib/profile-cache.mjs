import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { readTextIfExists } from './files.mjs';

const notStackFiles = new Set(['learning-log.md']);
// PROFILE.md is read on its own; a README describes the Profile for people and holds no principles.
const NOT_AREA_FILES = new Set(['PROFILE.md', 'README.md']);

const partOf = (profile, target, content) => ({
  target,
  text: `<!-- Profile: ${profile.name} (${profile.source}) -->\n${content}`,
});

const markdownIn = async (dir) => {
  const entries = await readdir(dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md') && !NOT_AREA_FILES.has(entry.name))
    .map((entry) => entry.name);
};

const stackDirsOf = async (profile) => {
  if (profile.stack) return [{ stack: profile.stack, dir: profile.dir }];
  const entries = await readdir(profile.dir, { withFileTypes: true });
  return entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({ stack: entry.name, dir: join(profile.dir, entry.name) }));
};

const stackWideFilesOf = async (profile) => {
  if (profile.stack) return [{ stack: profile.stack, path: join(profile.dir, 'PROFILE.md') }];
  const stackFiles = (await markdownIn(profile.dir)).filter((name) => !notStackFiles.has(name));
  return stackFiles.map((name) => ({ stack: name.slice(0, -'.md'.length), path: join(profile.dir, name) }));
};

const wholeStackParts = async (profile) => {
  const names = ['PROFILE.md', ...(await markdownIn(profile.dir)).sort()];
  const texts = await Promise.all(names.map((name) => readFile(join(profile.dir, name), 'utf8')));
  return [partOf(profile, `${profile.stack}.md`, texts.join('\n'))];
};

const projectParts = async (profile) => {
  if (profile.stack) return [];
  const content = await readTextIfExists(join(profile.dir, 'PROFILE.md'));
  return content === undefined ? [] : [partOf(profile, 'project.md', content)];
};

const stackWideParts = async (profile) =>
  Promise.all(
    (await stackWideFilesOf(profile)).map(async ({ stack, path }) =>
      partOf(profile, join(stack, 'general.md'), await readFile(path, 'utf8')),
    ),
  );

const areaParts = async (profile) => {
  const parts = [];
  for (const { stack, dir } of await stackDirsOf(profile)) {
    for (const name of await markdownIn(dir)) {
      parts.push(partOf(profile, join(stack, name), await readFile(join(dir, name), 'utf8')));
    }
  }
  return parts;
};

const partsOf = async (profile) => {
  if (profile.areas === false) return wholeStackParts(profile);
  return [...(await projectParts(profile)), ...(await stackWideParts(profile)), ...(await areaParts(profile))];
};

const cacheTarget = (target, wholeStacks) => {
  const [stack] = target.split(/[\\/]/);
  return wholeStacks.has(stack) ? `${stack}.md` : target;
};

/** Replaces cacheDir with each Profile's parts, concatenated per target file in list order; returns target → text. */
export const writeProfileCache = async (profiles, cacheDir, wholeStacks) => {
  const files = new Map();
  for (const profile of profiles) {
    for (const part of await partsOf(profile)) {
      const target = cacheTarget(part.target, wholeStacks);
      files.set(target, (files.get(target) ?? '') + part.text);
    }
  }
  await rm(cacheDir, { recursive: true, force: true });
  await mkdir(cacheDir, { recursive: true });
  for (const [target, text] of files) {
    await mkdir(join(cacheDir, target, '..'), { recursive: true });
    await writeFile(join(cacheDir, target), text);
  }
  return files;
};
