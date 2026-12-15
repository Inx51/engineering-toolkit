#!/usr/bin/env node
// ADR prompt (SPEC 6.9): PreToolUse Bash|PowerShell|Write|Edit|MultiEdit; asks before an uncovered new dependency
// (DEC-01) and denies editing or deleting an ADR on the trunk (DEC-02).
import { adrPrompt } from './lib/adr-prompt.mjs';
import { runHook } from './lib/hook-runner.mjs';

await runHook('ADR prompt', adrPrompt);
