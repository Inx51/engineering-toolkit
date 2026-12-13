#!/usr/bin/env node
// Prints the bash that installs the named Tool Catalogue tools at their pinned versions, checksums checked
// (TLS-01), for the plugin repo's own CI: `node scripts/ci-install-tools.mjs gitleaks opengrep | bash`.
// The same lines /toolkit:init writes into a project's GitHub Actions pipeline.
import { githubInstallLines } from '../plugins/toolkit/hooks/lib/init-pipeline.mjs';

try {
  process.stdout.write(`${githubInstallLines(process.argv.slice(2)).join('\n')}\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exit(1);
}
