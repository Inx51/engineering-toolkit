// Secret scan (SPEC 6.6, DLV-09): the scanner, never a model, decides whether a commit or push holds a secret.
import { spawnSync } from 'node:child_process';
import { hookSettings } from './hook-settings.mjs';

const REPORT = ['--no-banner', '--log-level', 'error', '--redact', '--report-format', 'json', '--report-path', '-'];

const deny = (findings) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason:
    'Secret scan (DLV-09): gitleaks found ' +
    findings.map((finding) => `${finding.File}:${finding.StartLine} (${finding.RuleID})`).join(', ') +
    '. Remove the secret and load it from the secret mechanism instead.',
});

export const scan = async ({ cwd, tool_input }) => {
  if (!/\bgit\s+commit\b/.test(tool_input.command)) return;
  const settings = await hookSettings(cwd, 'secret_scan');
  const result = spawnSync(settings.tool, ['git', '--staged', ...REPORT], { cwd, encoding: 'utf8' });
  const findings = JSON.parse(result.stdout);
  if (findings.length > 0) return deny(findings);
};
