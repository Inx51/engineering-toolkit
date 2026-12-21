import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const json = async (path) => JSON.parse(await readFile(`${root}${path}`, 'utf8'));
const { buildCopilotHooks } = await import(`${root}scripts/build-copilot.mjs`);

const claudeHooks = {
  hooks: {
    SessionStart: [{ matcher: 'startup|resume|clear|compact', hooks: [{ type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/load-profiles.mjs"' }] }],
    PreToolUse: [
      {
        matcher: 'Bash',
        hooks: [
          { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/a.mjs"' },
          { type: 'command', command: 'node "${CLAUDE_PLUGIN_ROOT}/hooks/b.mjs" guard' },
        ],
      },
    ],
  },
};

test('Given_claude_hooks_When_copilot_hooks_are_built_Then_the_file_is_version_1_with_flat_command_entries', () => {
  const built = buildCopilotHooks(claudeHooks);

  assert.equal(built.version, 1);
  assert.deepEqual(built.hooks.PreToolUse, [
    { type: 'command', matcher: 'Bash', bash: 'node "${PLUGIN_ROOT}/hooks/a.mjs" || true', env: { TOOLKIT_HOST: 'copilot' }, timeoutSec: 30 },
    { type: 'command', matcher: 'Bash', bash: 'node "${PLUGIN_ROOT}/hooks/b.mjs" guard || true', env: { TOOLKIT_HOST: 'copilot' }, timeoutSec: 30 },
  ]);
});

test('Given_a_session_start_matcher_When_copilot_hooks_are_built_Then_the_matcher_is_dropped', () => {
  const [entry] = buildCopilotHooks(claudeHooks).hooks.SessionStart;

  assert.equal(entry.matcher, undefined);
  assert.equal(entry.bash, 'node "${PLUGIN_ROOT}/hooks/load-profiles.mjs" || true');
});

test('Given_the_committed_files_When_compared_with_a_fresh_build_Then_copilot_hooks_are_up_to_date', async () => {
  const fresh = buildCopilotHooks(await json('plugins/toolkit/hooks/hooks.json'));

  assert.deepEqual(await json('plugins/toolkit/copilot/hooks.json'), fresh);
});

test('Given_the_toolkit_plugin_When_copilot_looks_for_its_manifest_Then_it_points_to_the_copilot_hooks', async () => {
  const manifest = await json('plugins/toolkit/.plugin/plugin.json');
  const claudeManifest = await json('plugins/toolkit/.claude-plugin/plugin.json');

  assert.equal(manifest.name, claudeManifest.name);
  assert.equal(manifest.hooks, 'copilot/hooks.json');
});

test('Given_a_skill_using_CLAUDE_SKILL_DIR_When_read_on_another_host_Then_it_says_what_the_variable_means', async () => {
  const { readdir } = await import('node:fs/promises');
  const skills = [];
  for (const plugin of await readdir(`${root}plugins`)) {
    for (const skill of await readdir(`${root}plugins/${plugin}/skills`).catch(() => [])) skills.push(`plugins/${plugin}/skills/${skill}/SKILL.md`);
  }
  const missing = [];
  for (const path of skills) {
    const text = await readFile(`${root}${path}`, 'utf8').catch(() => '');
    const usesIt = text.includes('${CLAUDE_SKILL_DIR}');
    if (usesIt && !text.includes('is this skill\'s own folder')) missing.push(path);
  }

  assert.deepEqual(missing, []);
});

test('Given_a_hook_script_that_cannot_start_When_the_copilot_command_runs_Then_it_exits_0_so_the_tool_call_is_not_denied', async () => {
  const { spawnSync } = await import('node:child_process');
  const [entry] = buildCopilotHooks(claudeHooks).hooks.SessionStart;
  const command = entry.bash.replace('${PLUGIN_ROOT}', '/nonexistent/plugin/root');

  const result = spawnSync('bash', ['-c', command], { encoding: 'utf8' });

  assert.equal(result.status, 0);
});

test('Given_every_skill_and_agent_When_its_frontmatter_is_read_strictly_Then_no_plain_value_holds_a_colon_space_or_a_comment', async () => {
  const { readdir } = await import('node:fs/promises');
  const files = [];
  for (const plugin of await readdir(`${root}plugins`)) {
    for (const skill of await readdir(`${root}plugins/${plugin}/skills`).catch(() => [])) files.push(`plugins/${plugin}/skills/${skill}/SKILL.md`);
    for (const agent of await readdir(`${root}plugins/${plugin}/agents`).catch(() => [])) files.push(`plugins/${plugin}/agents/${agent}`);
  }
  const bad = [];
  for (const file of files) {
    const text = await readFile(`${root}${file}`, 'utf8').catch(() => '');
    const frontmatter = text.match(/^---\n([\s\S]*?)\n---/)?.[1] ?? '';
    for (const line of frontmatter.split('\n')) {
      const value = line.match(/^[\w-]+:\s+(.*)$/)?.[1];
      const isPlain = value !== undefined && !/^["'|>\[{]/.test(value);
      if (isPlain && /: | #/.test(value)) bad.push(`${file}: ${line.slice(0, 40)}`);
    }
  }

  assert.deepEqual(bad, []);
});
