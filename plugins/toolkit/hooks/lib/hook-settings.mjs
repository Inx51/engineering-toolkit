// A process hook's settings (SPEC 6): its key in `.toolkit/cache/settings.json`, built by the Profile loader.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

const OFF = { enabled: false };

// No settings cache means the loader never ran here (toolkit not enabled): every hook stays out of the way.
export const hookSettings = async (cwd, key) => {
  try {
    return JSON.parse(await readFile(join(cwd, '.toolkit/cache/settings.json'), 'utf8'))[key] ?? OFF;
  } catch (error) {
    if (error.code === 'ENOENT') return OFF;
    throw error;
  }
};
