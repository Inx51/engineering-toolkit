#!/usr/bin/env node
// SessionStart hook (SPEC 6.1): builds the Profile cache and injects the index. Never fails the session.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { pluginEnabledCheck, toolkitVersionOf } from './lib/plugin-state.mjs';
import { loadProfiles } from './lib/profile-loader.mjs';

const load = async (cwd) => {
  const isPluginEnabled = await pluginEnabledCheck([
    join(cwd, '.claude/settings.local.json'),
    join(cwd, '.claude/settings.json'),
    join(homedir(), '.claude/settings.json'),
  ]);
  const toolkitVersion = await toolkitVersionOf(join(homedir(), '.claude/plugins/installed_plugins.json'));
  const pluginRoot = process.env.CLAUDE_PLUGIN_ROOT;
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
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } }));
