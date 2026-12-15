// The ADR prompt's skips (SPEC 2.8): *skip once* lasts the session (`.toolkit/cache/adr/{session}.json`);
// *not ADR-worthy here* is an `adr_prompt.not_worthy` entry in the project Profile's `settings.json`, copied into
// the settings cache too so the hook honours it before the next session rebuilds the cache.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { readTextIfExists } from './files.mjs';
import { addToList } from './profile-create.mjs';

const PROJECT_PROFILE = '.toolkit/profile';
const SESSION_ID = /^[A-Za-z0-9_-]+$/;

const readJsonOr = async (path, fallback) => JSON.parse((await readTextIfExists(path)) ?? JSON.stringify(fallback));

const writeJson = async (path, value) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`);
};

const skipsPath = (repo, session) => {
  if (!SESSION_ID.test(session ?? '')) throw new Error(`not a session id: ${session}`);
  return join(repo, '.toolkit/cache/adr', `${session}.json`);
};

/** The `covers` entries skipped once in this session. */
export const sessionSkips = async (repo, session) => (await readJsonOr(skipsPath(repo, session), { skipped: [] })).skipped;

/** Skips the prompt for these `covers` entries for the rest of the session. */
export const skipOnce = async (repo, session, covers) => {
  const skipped = [...new Set([...(await sessionSkips(repo, session)), ...covers])];
  await writeJson(skipsPath(repo, session), { skipped });
  return { skipped };
};

const withNotWorthy = (settings, entry) => ({
  ...settings,
  adr_prompt: { ...settings.adr_prompt, not_worthy: [...(settings.adr_prompt?.not_worthy ?? []), entry] },
});

const appendTo = async (path, entry) => writeJson(path, withNotWorthy(await readJsonOr(path, {}), entry));

/** Records a lasting "not ADR-worthy here" in the project Profile (listed if it was not) and the settings cache. */
export const recordNotWorthy = async (repo, covers, reason) => {
  if (!reason?.trim()) throw new Error('not ADR-worthy here needs a reason');
  const entry = { covers, reason: reason.trim() };
  await appendTo(join(repo, PROJECT_PROFILE, 'settings.json'), entry);
  await addToList(repo, { path: PROJECT_PROFILE });
  const cache = join(repo, '.toolkit/cache/settings.json');
  if (await readTextIfExists(cache)) await appendTo(cache, entry);
  return entry;
};
