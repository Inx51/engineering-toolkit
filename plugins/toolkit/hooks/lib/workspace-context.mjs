// The workspace part of SessionStart (SPEC 6.1): workspace.md, the repos changed since the last scan,
// and only the systems list + path when workspace.md is too long.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { childReposOf, headOf, scannedRootAbove } from './workspace-scan.mjs';

const MAX_CHARS = 8000;

const scannedHeadsOf = async (root) => {
  try {
    const { repos } = JSON.parse(await readFile(join(root, '.toolkit/cache/scan.json'), 'utf8'));
    return new Map(repos.map((repo) => [repo.name, repo.head]));
  } catch {
    return new Map();
  }
};

const changedReposOf = async (root) => {
  const scanned = await scannedHeadsOf(root);
  const names = await childReposOf(root);
  return names.filter((name) => !scanned.has(name) || scanned.get(name) !== headOf(join(root, name)));
};

const changedLine = (changed) =>
  changed.length === 0 ? '' : `\nRepos changed since the last scan (rescan when a skill needs their facts): ${changed.join(', ')}\n`;

const systemsListOf = (markdown) => markdown.match(/^## Systems\n[\s\S]*?(?=^## |(?![\s\S]))/m)?.[0] ?? '';

const fittingWorkspaceMd = (markdown, path) =>
  markdown.length <= MAX_CHARS ? markdown : `${systemsListOf(markdown)}\nThe full workspace memory: ${path}\n`;

/** The workspace text to inject for a session at cwd; '' when no workspace cache is at or above it. */
export const workspaceContextOf = async (cwd) => {
  const root = scannedRootAbove(cwd);
  if (root === undefined) return '';
  const path = join(root, '.toolkit/cache/workspace.md');
  const markdown = await readFile(path, 'utf8');
  return `# Workspace (${root})\n\n${fittingWorkspaceMd(markdown, path)}${changedLine(await changedReposOf(root))}`;
};
