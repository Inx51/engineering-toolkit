import { readTextIfExists } from './files.mjs';

const marketplace = 'engineering-toolkit';

/** The installed toolkit's short commit, from Claude Code's installed_plugins.json; 'local' when it has none. */
export const toolkitVersionOf = async (installedPluginsPath) => {
  const text = await readTextIfExists(installedPluginsPath);
  const installs = text === undefined ? undefined : JSON.parse(text).plugins?.[`toolkit@${marketplace}`];
  return installs?.[0]?.gitCommitSha?.slice(0, 7) ?? 'local';
};
