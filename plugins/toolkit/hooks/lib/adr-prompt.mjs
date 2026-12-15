// The ADR prompt (SPEC 6.9): PreToolUse on installs and manifest edits asks before a new dependency nothing
// covers (DEC-01); denies editing or deleting an ADR already on the trunk (DEC-02).
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { dirname, join, matchesGlob, relative, resolve } from 'node:path';
import { coveringAdr, currentAdrs, DEFAULT_FOLDER } from './adr-log.mjs';
import { familyOf, installedBy, packagesIn } from './adr-packages.mjs';
import { sessionSkips } from './adr-skips.mjs';
import { loadCatalogue } from './catalogue.mjs';
import { readTextIfExists } from './files.mjs';
import { hookSettings } from './hook-settings.mjs';

const APPEND_ONLY = 'ADRs are append-only: write a new one that supersedes it (DEC-02).';
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
const TRUNKS = ['origin/main', 'origin/master', 'main', 'master'];

const git = (repo, ...args) => {
  try {
    return execFileSync('git', args, { cwd: repo, encoding: 'utf8', stdio: 'pipe' }).trim();
  } catch {
    return undefined;
  }
};

const existingDirOf = (path) => (existsSync(path) ? path : existingDirOf(dirname(path)));

// ---- Where and what

const repoOf = (event) => {
  const from = SHELL_TOOLS.has(event.tool_name) ? event.cwd : dirname(resolve(event.cwd ?? '.', event.tool_input.file_path));
  return git(existingDirOf(from), 'rev-parse', '--show-toplevel');
};

/** `{ ecosystem: [globs] }` from the per-stack `manifests` of the settings. */
const manifestGlobs = (settings) => {
  const globs = {};
  for (const byEcosystem of Object.values(settings.manifests ?? {})) {
    for (const [ecosystem, list] of Object.entries(byEcosystem)) globs[ecosystem] = [...(globs[ecosystem] ?? []), ...list];
  }
  return globs;
};

const ecosystemOfFile = (globs, file) => Object.keys(globs).find((ecosystem) => globs[ecosystem].some((glob) => matchesGlob(file, glob)));

// ---- Append-only (DEC-02)

const trunkOf = (repo) => TRUNKS.find((ref) => git(repo, 'rev-parse', '--verify', '--quiet', ref) !== undefined);

const isAdrPath = (path, folder) => dirname(path) === folder && /^\d{4}-.*\.md$/.test(path.split('/').at(-1));

const onTrunk = (repo, path) => {
  const trunk = trunkOf(repo);
  return trunk !== undefined && git(repo, 'cat-file', '-e', `${trunk}:${path}`) !== undefined;
};

/** Shell commands that delete, move or rewrite their file operands. */
const changesFiles = ([tool, sub, ...rest]) =>
  ['rm', 'mv', 'unlink'].includes(tool) || (tool === 'git' && ['rm', 'mv'].includes(sub)) || (tool === 'sed' && [sub, ...rest].includes('-i'));

const shellTouched = (command, repo, cwd) =>
  command.split(/&&|\|\||[;|\n]/).map((part) => part.trim().split(/\s+/)).filter(changesFiles)
    .flatMap((tokens) => tokens.slice(1).filter((token) => !token.startsWith('-')).map((token) => relative(repo, resolve(cwd, token))));

const touchedPaths = (event, repo) => {
  if (SHELL_TOOLS.has(event.tool_name)) return shellTouched(event.tool_input.command ?? '', repo, event.cwd ?? repo);
  return [relative(repo, resolve(event.cwd ?? repo, event.tool_input.file_path))];
};

const editsCommittedAdr = (event, repo, folder) =>
  touchedPaths(event, repo).some((path) => isAdrPath(path, folder) && onTrunk(repo, path));

// ---- New dependencies (DEC-01)

const applyEdits = (text, edits) =>
  edits.reduce((current, edit) => (edit.replace_all ? current.replaceAll(edit.old_string, edit.new_string) : current.replace(edit.old_string, edit.new_string)), text);

const afterWrite = (event, before) => {
  if (event.tool_name === 'Write') return event.tool_input.content;
  return applyEdits(before, event.tool_input.edits ?? [event.tool_input]);
};

const addedByEdit = async (event, repo, globs) => {
  const path = resolve(event.cwd ?? repo, event.tool_input.file_path);
  const ecosystem = ecosystemOfFile(globs, relative(repo, path));
  if (!ecosystem) return [];
  const before = (await readTextIfExists(path)) ?? '';
  const known = new Set(packagesIn(ecosystem, before));
  return packagesIn(ecosystem, afterWrite(event, before)).filter((id) => !known.has(id)).map((id) => ({ ecosystem, id }));
};

const candidatesOf = (event, repo, globs) =>
  SHELL_TOOLS.has(event.tool_name) ? installedBy(event.tool_input.command ?? '', Object.keys(globs)) : addedByEdit(event, repo, globs);

/** Every package the repo's manifests name now, per ecosystem (tracked and untracked files). */
const packagesInUse = async (repo, globs) => {
  const files = (git(repo, 'ls-files', '--cached', '--others', '--exclude-standard') ?? '').split('\n').filter(Boolean);
  const inUse = {};
  for (const file of files) {
    const ecosystem = ecosystemOfFile(globs, file);
    if (ecosystem) inUse[ecosystem] = [...(inUse[ecosystem] ?? []), ...packagesIn(ecosystem, await readFile(join(repo, file), 'utf8'))];
  }
  return inUse;
};

const catalogueDefaults = () =>
  new Set([...loadCatalogue().tools.values()].filter((tool) => tool.status === 'default' && tool.install?.package).map((tool) => `${tool.install.kind}:${tool.install.package}`));

const inUseFilter = (inUse) => ({ ecosystem, id }) => {
  const used = inUse[ecosystem] ?? [];
  return !used.includes(id) && !used.some((other) => familyOf(ecosystem, other) === familyOf(ecosystem, id));
};

/** The `covers` lists that silence the prompt: in-force ADRs, `not_worthy` entries and this session's skips. */
const coveringLists = async (repo, settings, session) => [
  ...(await currentAdrs(repo, { folder: settings.folder })),
  ...(settings.not_worthy ?? []),
  { covers: session ? await sessionSkips(repo, session) : [] },
];

const uncovered = async (event, repo, settings, globs) => {
  const candidates = (await candidatesOf(event, repo, globs)).filter(inUseFilter(await packagesInUse(repo, globs)));
  if (!candidates.length) return [];
  const defaults = catalogueDefaults();
  const lists = (await coveringLists(repo, settings, event.session_id)).map((list) => ({ covers: list.covers ?? [] }));
  return candidates.map(({ ecosystem, id }) => `${ecosystem}:${id}`).filter((entry) => !defaults.has(entry) && !coveringAdr(lists, entry));
};

// ---- Answers

const deny = (reason) => ({ hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: reason });

const ask = (entries) => {
  const [noun, verb] = entries.length === 1 ? ['dependency', 'has'] : ['dependencies', 'have'];
  return {
    hookEventName: 'PreToolUse',
    permissionDecision: 'ask',
    permissionDecisionReason:
      `New ${noun} ${entries.join(', ')} ${verb} no ADR (DEC-01). Yes: install, then Claude offers the ADR. ` +
      'No: stop; tell Claude to skip or why. If no one can answer (headless), Claude writes the ADR first and retries.',
    additionalContext:
      `toolkit ADR prompt: ${entries.join(', ')} ${verb} no ADR. Once this runs, use the toolkit:adr skill to offer the ` +
      'ADR (options, recommendation, then write / skip once / not ADR-worthy here / turn off).',
  };
};

/** The hook's answer for one PreToolUse event, or undefined to stay out of the way. */
export const adrPrompt = async (event) => {
  const repo = repoOf(event);
  if (repo === undefined) return undefined;
  const settings = await hookSettings(repo, 'adr_prompt');
  if (!settings.enabled) return undefined;
  if (editsCommittedAdr(event, repo, settings.folder ?? DEFAULT_FOLDER)) return deny(APPEND_ONLY);
  const entries = await uncovered(event, repo, settings, manifestGlobs(settings));
  return entries.length ? ask(entries) : undefined;
};
