#!/usr/bin/env node
// Acceptance-test lock (SPEC 6.4): PreToolUse Write|Edit|MultiEdit; "ask" on acceptance tests while the gate is red.
import { lock } from './lib/acceptance-lock.mjs';
import { runHook } from './lib/hook-runner.mjs';

await runHook('Acceptance-test lock', lock);
