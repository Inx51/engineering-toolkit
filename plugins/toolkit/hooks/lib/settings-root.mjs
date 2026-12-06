// SPEC 2.6: every file is handled under its own repo's settings and state, also in a session at a workspace root.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

/**
 * The repo whose settings apply to path (which need not exist yet): the nearest folder at or above it holding the
 * loader's `.toolkit/cache/settings.json`, which is written only at repo roots. Undefined when there is none.
 */
export const settingsRootOf = (path) => {
  if (existsSync(join(path, '.toolkit/cache/settings.json'))) return path;
  const parent = dirname(path);
  return parent === path ? undefined : settingsRootOf(parent);
};

const LEADING_CD = /^\s*cd\s+("[^"]*"|'[^']*'|[^\s;&|]+)\s*&&/;

/** Where a Bash command runs: a leading `cd <dir> &&` resolved against cwd, else cwd. PreToolUse sees cwd before that cd. */
export const commandDirOf = (cwd, command) => {
  const dir = command.match(LEADING_CD)?.[1];
  return dir === undefined ? cwd : resolve(cwd, dir.replace(/^['"]|['"]$/g, ''));
};
