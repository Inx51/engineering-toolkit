// Secret scan (SPEC 6.6, DLV-09): the scanner, never a model, decides whether a commit or push holds a secret.
import { spawnSync } from 'node:child_process';
import { hookSettings } from './hook-settings.mjs';
import { commandDirOf, settingsRootOf } from './settings-root.mjs';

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

// Until the Tool Catalogue data exists (build step 8), the install hint lives here.
const INSTALL_HINT = 'install the binary from https://github.com/gitleaks/gitleaks/releases and put it on the PATH';

const notInstalled = (tool) => `${tool} is not installed, so nothing was scanned for secrets (${INSTALL_HINT}).`;

const failed = (tool, result) =>
  `${tool} failed (exit ${result.status}: ${result.stderr.trim().split('\n').at(-1)}), so nothing was scanned for secrets.`;

// fail_closed: only the user lets an unscanned commit or push through.
const unscanned = (why, failClosed) => {
  const message = `Secret scan (DLV-09): ${why}`;
  return failClosed
    ? {
        hookEventName: 'PreToolUse',
        permissionDecision: 'ask',
        permissionDecisionReason: `${message} Approve only if you accept going ahead unscanned.`,
      }
    : { systemMessage: message };
};

// gitleaks exits 0 when clean and 1 with findings; anything else means it did not scan.
const SCANNED = [0, 1];

export const scan = async ({ cwd, tool_input }) => {
  const scope = SCOPES[scopeOf(tool_input.command)];
  if (!scope) return;
  const repo = settingsRootOf(commandDirOf(cwd, tool_input.command));
  if (repo !== undefined) return scanIn(repo, scope);
};

const scanIn = async (cwd, scope) => {
  const settings = await hookSettings(cwd, 'secret_scan');
  if (settings.enabled === false) return;
  const result = spawnSync(settings.tool, ['git', ...scope.args, ...REPORT], { cwd, encoding: 'utf8' });
  if (result.error?.code === 'ENOENT') return unscanned(notInstalled(settings.tool), settings.fail_closed);
  if (!SCANNED.includes(result.status)) return unscanned(failed(settings.tool, result), settings.fail_closed);
  const findings = JSON.parse(result.stdout);
  if (findings.length > 0) return deny(findings, scope.fix);
};
