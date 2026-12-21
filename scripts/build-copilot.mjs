// Builds the GitHub Copilot side of the toolkit plugin from the Claude Code side, so there is one source:
//   node scripts/build-copilot.mjs   (writes plugins/toolkit/copilot/hooks.json)
// Copilot reads PascalCase events with Claude matchers and snake_case payloads; its hook file is version 1 with flat
// command entries. TOOLKIT_HOST=copilot tells the hook scripts to speak Copilot's output format (hooks/lib/host.mjs).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Claude's `source` values include clear and compact; Copilot's are startup, resume and new: no matcher there.
const MATCHER_FREE = new Set(['SessionStart']);

const entryOf = (event, matcher, hook) => ({
  type: 'command',
  ...(matcher && !MATCHER_FREE.has(event) ? { matcher } : {}),
  // `|| true`: Copilot denies a tool call when a preToolUse hook exits non-zero, so a hook that cannot start (the plugin
  // root unresolved, Node missing) must let the call through, as the toolkit does for any hook that cannot run.
  bash: `${hook.command.replaceAll('${CLAUDE_PLUGIN_ROOT}', '${PLUGIN_ROOT}')} || true`,
  env: { TOOLKIT_HOST: 'copilot' },
  timeoutSec: 30,
});

export const buildCopilotHooks = ({ hooks }) => ({
  version: 1,
  hooks: Object.fromEntries(
    Object.entries(hooks).map(([event, groups]) => [
      event,
      groups.flatMap(({ matcher, hooks: list }) => list.map((hook) => entryOf(event, matcher, hook))),
    ]),
  ),
});

const write = async () => {
  const plugin = fileURLToPath(new URL('../plugins/toolkit/', import.meta.url));
  const claude = JSON.parse(await readFile(`${plugin}hooks/hooks.json`, 'utf8'));
  await mkdir(`${plugin}copilot`, { recursive: true });
  await writeFile(`${plugin}copilot/hooks.json`, `${JSON.stringify(buildCopilotHooks(claude), null, 2)}\n`);
};

if (process.argv[1] === fileURLToPath(import.meta.url)) await write();
