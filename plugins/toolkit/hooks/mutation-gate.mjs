#!/usr/bin/env node
// Mutation gate (SPEC 6.5): PreToolUse Bash `git commit`; no commit after green without a passing mutation run.
import { runHook } from './lib/hook-runner.mjs';
import { gate } from './lib/mutation-gate.mjs';

await runHook('Mutation gate', gate);
