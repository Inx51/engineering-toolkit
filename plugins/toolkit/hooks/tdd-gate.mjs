#!/usr/bin/env node
// TDD gate (SPEC 6.3). `record`: PostToolUse Bash, remembers red/green per session.
// `guard`: PreToolUse writes, denies production-code changes unless red or a refactor is open.
import { runHook } from './lib/hook-runner.mjs';
import { guard, record } from './lib/tdd-gate.mjs';

const modes = { guard, record };

await runHook('TDD gate', async (event) => modes[process.argv[2]]?.(event));
