#!/usr/bin/env node
// SessionStart hook (SPEC 6.1): builds the Profile cache and injects the index.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { text } from 'node:stream/consumers';
import { pluginEnabledCheck } from './lib/plugin-state.mjs';
import { loadProfiles } from './lib/profile-loader.mjs';

const { cwd } = JSON.parse(await text(process.stdin));
const isPluginEnabled = await pluginEnabledCheck([
  join(cwd, '.claude/settings.local.json'),
  join(cwd, '.claude/settings.json'),
  join(homedir(), '.claude/settings.json'),
]);
const additionalContext = await loadProfiles({ cwd, pluginRoot: process.env.CLAUDE_PLUGIN_ROOT, isPluginEnabled });
process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext } }));
