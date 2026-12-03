#!/usr/bin/env node
// Acceptance-test lock (SPEC 6.4): PreToolUse Write|Edit|MultiEdit; "ask" on acceptance tests while the gate is red.
import { text } from 'node:stream/consumers';
import { lock } from './lib/acceptance-lock.mjs';

const output = await lock(JSON.parse(await text(process.stdin)));
if (output) process.stdout.write(JSON.stringify({ hookSpecificOutput: output }));
