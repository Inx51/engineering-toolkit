#!/usr/bin/env node
// SessionStart hook (SPEC 6.1): builds the Profile cache and injects the index. Never fails the session.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { fileURLToPath } from 'node:url';
import { formatOutput, hostOf } from './lib/host.mjs';
import { pluginEnabledCheck, settingsPathsFor, toolkitVersionOf } from './lib/plugin-state.mjs';
import { loadProfiles } from './lib/profile-loader.mjs';

const load = async (cwd) => {
  const isPluginEnabled = await pluginEnabledCheck(settingsPathsFor(cwd));
  const toolkitVersion = await toolkitVersionOf(join(homedir(), '.claude/plugins/installed_plugins.json'));
  // The hooks folder sits in the plugin root, so the root is known on any host without a host variable.
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT ?? fileURLToPath(new URL('..', import.meta.url));
  return loadProfiles({ cwd, pluginRoot, isPluginEnabled, toolkitVersion });
};

const contextFor = async () => {
  try {
    const { cwd } = JSON.parse(await text(process.stdin));
    return await load(cwd);
  } catch (error) {
    return `Warning: the toolkit could not load its Profiles: ${error.message}`;
  }
};

const additionalContext = await contextFor();
const output = { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } };
process.stdout.write(JSON.stringify(formatOutput(output, hostOf(process.env))));
