#!/usr/bin/env node
// toolkit:scan-workspace's script. `scan.mjs root <cwd>` prints {"root"} or {"ask": parent};
// `scan.mjs <root>` writes `{root}/.toolkit/cache/scan.json` and prints it.
import { resolve } from 'node:path';
import { scanWorkspace, workspaceRootOf } from '../../hooks/lib/workspace-scan.mjs';

const [first, second] = process.argv.slice(2);
const answer = first === 'root' ? await workspaceRootOf(resolve(second ?? '.')) : await scanWorkspace(resolve(first ?? '.'));
process.stdout.write(`${JSON.stringify(answer, null, 2)}\n`);
