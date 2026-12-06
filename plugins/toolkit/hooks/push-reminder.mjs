#!/usr/bin/env node
// PreToolUse Bash hook (SPEC 6.8): on `git push`, names the commits not reviewed since the last /toolkit:review.
import { runHook } from './lib/hook-runner.mjs';
import { remind } from './lib/push-reminder.mjs';

await runHook('Push reminder', remind);
