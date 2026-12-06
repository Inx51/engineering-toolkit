#!/usr/bin/env node
// Secret scan (SPEC 6.6, DLV-09): PreToolUse Bash `git commit` / `git push`; a finding denies, a missing scanner asks.
import { runHook } from './lib/hook-runner.mjs';
import { scan } from './lib/secret-scan.mjs';

await runHook('Secret scan', scan);
