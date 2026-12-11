// Opengrep (SPEC 6.7, TLS-03): after a file write, the repo's own Opengrep rules check that file; findings go
// back to Claude to fix in its next step. A missing tool never blocks (TLS-07).
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import { hookSettings } from './hook-settings.mjs';
import { settingsRootOf } from './settings-root.mjs';

// Until the Tool Catalogue data exists (build step 8), the install hint lives here.
const INSTALL_HINT = 'install the binary from https://github.com/opengrep/opengrep/releases and put it on the PATH';

/** The repo's committed rule folders from `opengrep.rules.{stack}`, those that exist. */
const ruleFoldersOf = (repo, settings) =>
  Object.values(settings.rules ?? {})
    .map((folder) => join(repo, folder))
    .filter((folder) => existsSync(folder));

export const check = async ({ session_id, tool_input }) => {
  const file = tool_input?.file_path;
  const repo = file && settingsRootOf(dirname(file));
  if (repo === undefined) return undefined;
  const settings = await hookSettings(repo, 'opengrep');
  const folders = settings.enabled ? ruleFoldersOf(repo, settings) : [];
  if (folders.length === 0) return undefined;
  return scan({ repo, file, folders, session: session_id });
};

const scan = async ({ repo, file, folders, session }) => {
  const args = ['scan', '--json', '--quiet', ...folders.flatMap((folder) => ['--config', folder]), file];
  const result = spawnSync('opengrep', args, { cwd: repo, encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') return warnOnce(repo, session);
  if (result.error) throw result.error;
  return verdict(repo, JSON.parse(result.stdout));
};

const verdict = (repo, { results, errors }) => {
  if (errors?.length > 0) return { systemMessage: `Opengrep could not check the file: ${errors[0].message}` };
  const findings = [...new Set(results.map((result) => describe(repo, result)))];
  if (findings.length === 0) return undefined;
  return { decision: 'block', reason: `Opengrep found: ${findings.join(' ')} Fix these before going on.` };
};

// check_id carries the rule file's folder path as a prefix; the rule's own id is `{stack}.{name}`.
const ruleIdOf = (checkId) => checkId.split('.').slice(-2).join('.');

const describe = (repo, { check_id, path, start, extra }) =>
  `${relative(repo, path)}:${start.line} ${ruleIdOf(check_id)}: ${extra.message.trim()}`;

const warnOnce = async (repo, session) => {
  const marker = join(repo, '.toolkit/cache/opengrep', `${session}.warned`);
  if (existsSync(marker)) return undefined;
  await mkdir(dirname(marker), { recursive: true });
  await writeFile(marker, '');
  return { systemMessage: `Opengrep is not installed, so written files are not checked against the repo's rules (${INSTALL_HINT}).` };
};
