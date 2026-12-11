#!/usr/bin/env node
// Opengrep (SPEC 6.7): PostToolUse Write|Edit|MultiEdit; the repo's rules check the written file, findings block.
import { runHook } from './lib/hook-runner.mjs';
import { check } from './lib/opengrep.mjs';

await runHook('Opengrep', check);
