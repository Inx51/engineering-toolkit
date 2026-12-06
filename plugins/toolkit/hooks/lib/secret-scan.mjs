// Secret scan (SPEC 6.6, DLV-09): the scanner, never a model, decides whether a commit or push holds a secret.
import { spawnSync } from 'node:child_process';
import { hookSettings } from './hook-settings.mjs';

const REPORT = ['--no-banner', '--log-level', 'error', '--redact', '--report-format', 'json', '--report-path', '-'];

// commit: the staged changes; push: every commit no remote has yet.
const SCOPES = {
  commit: { args: ['--staged'], fix: 'Remove the secret' },
  push: {
    args: ['--log-opts=HEAD --not --remotes'],
    fix: 'Remove the secret from those commits (amend or rebase; it is not pushed yet)',
  },
};

const scopeOf = (command) => command.match(/\bgit\s+(commit|push)\b/)?.[1];

const located = (finding) =>
  `${finding.File}:${finding.StartLine} (${finding.RuleID})` + (finding.Commit ? ` in ${finding.Commit.slice(0, 7)}` : '');

const deny = (findings, fix) => ({
  hookEventName: 'PreToolUse',
  permissionDecision: 'deny',
  permissionDecisionReason:
    `Secret scan (DLV-09): gitleaks found ${findings.map(located).join(', ')}. ` +
    `${fix} and load it from the secret mechanism instead.`,
});

export const scan = async ({ cwd, tool_input }) => {
  const scope = SCOPES[scopeOf(tool_input.command)];
  if (!scope) return;
  const settings = await hookSettings(cwd, 'secret_scan');
  const result = spawnSync(settings.tool, ['git', ...scope.args, ...REPORT], { cwd, encoding: 'utf8' });
  const findings = JSON.parse(result.stdout);
  if (findings.length > 0) return deny(findings, scope.fix);
};
