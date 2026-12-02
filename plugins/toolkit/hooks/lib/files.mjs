import { readFile } from 'node:fs/promises';

export const readTextIfExists = async (path) => {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
};

export const readJson = async (path) => JSON.parse(await readFile(path, 'utf8'));
