import { join } from 'node:path';
import { readTextIfExists } from './files.mjs';

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

/** Objects merge per key; scalars and arrays from `later` replace those in `earlier`; `$comment` keys are dropped. */
export const mergeSettings = (earlier, later) => {
  const merged = { ...earlier };
  for (const [key, value] of Object.entries(later)) {
    if (key === '$comment') continue;
    merged[key] = isObject(value) ? mergeSettings(isObject(earlier[key]) ? earlier[key] : {}, value) : value;
  }
  return merged;
};

/** Every Profile's settings.json merged in list order. */
export const settingsOf = async (profiles) => {
  let merged = {};
  for (const profile of profiles) {
    const text = await readTextIfExists(join(profile.dir, 'settings.json'));
    if (text !== undefined) merged = mergeSettings(merged, JSON.parse(text));
  }
  return merged;
};
