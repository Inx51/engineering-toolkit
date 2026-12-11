import { homedir } from 'node:os';
import { join } from 'node:path';
import { readTextIfExists } from './files.mjs';

const marketplace = 'engineering-toolkit';

/** The installed toolkit's short commit, from Claude Code's installed_plugins.json; 'local' when it has none. */
export const toolkitVersionOf = async (installedPluginsPath) => {
  const text = await readTextIfExists(installedPluginsPath);
  const installs = text === undefined ? undefined : JSON.parse(text).plugins?.[`toolkit@${marketplace}`];
  return installs?.[0]?.gitCommitSha?.slice(0, 7) ?? 'local';
};

const enabledPluginsIn = async (settingsPath) => {
  const text = await readTextIfExists(settingsPath);
  return text === undefined ? {} : (JSON.parse(text).enabledPlugins ?? {});
};

/** The settings files deciding which plugins are enabled for cwd, from most to least local. */
export const settingsPathsFor = (cwd) => [
  join(cwd, '.claude/settings.local.json'),
  join(cwd, '.claude/settings.json'),
  join(homedir(), '.claude/settings.json'),
];

/**
 * A check for whether one of this marketplace's plugins is enabled. settingsPaths run from most to least
 * local (local, project, user); the first that mentions the plugin decides; mentioned nowhere = disabled.
 * The toolkit itself always counts as enabled: this code only runs inside its hooks, and a toolkit loaded
 * with --plugin-dir (as in evals) appears in no settings file.
 */
export const pluginEnabledCheck = async (settingsPaths) => {
  const scopes = await Promise.all(settingsPaths.map(enabledPluginsIn));
  return (plugin) => {
    if (plugin === 'toolkit') return true;
    const key = `${plugin}@${marketplace}`;
    return scopes.find((enabled) => key in enabled)?.[key] === true;
  };
};
