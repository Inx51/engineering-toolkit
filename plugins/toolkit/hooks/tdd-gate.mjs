#!/usr/bin/env node
// TDD gate (SPEC 6.3). `record`: PostToolUse Bash, remembers red/green per session.
// `guard`: PreToolUse writes, denies production-code changes unless red or a refactor is open.
import { text } from 'node:stream/consumers';
import { guard, record } from './lib/tdd-gate.mjs';

const modes = { guard, record };

const run = async () => {
  const event = JSON.parse(await text(process.stdin));
  const output = await modes[process.argv[2]]?.(event);
  if (output) process.stdout.write(JSON.stringify({ hookSpecificOutput: output }));
};

await run();
