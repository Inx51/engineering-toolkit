#!/usr/bin/env node
// Skill hints (SPEC 6.2): UserPromptSubmit; one line naming the skills the prompt's keywords point at.
import { fileURLToPath } from 'node:url';
import { hintsFor } from './lib/skill-hints.mjs';
import { runHook } from './lib/hook-runner.mjs';
import { pluginEnabledCheck, settingsPathsFor } from './lib/plugin-state.mjs';

const hintsFile = fileURLToPath(new URL('./hints.json', import.meta.url));

await runHook('Skill hints', async (event) =>
  hintsFor(hintsFile, event, await pluginEnabledCheck(settingsPathsFor(event.cwd))),
);
