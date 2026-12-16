import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const readJson = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));

const plugins = ['toolkit', 'toolkit-dotnet', 'toolkit-go', 'toolkit-frontend', 'toolkit-infra'];

test('Given_the_repo_When_reading_the_marketplace_Then_it_lists_the_five_plugins_from_their_folders', async () => {
  const marketplace = await readJson('.claude-plugin/marketplace.json');

  assert.equal(marketplace.name, 'engineering-toolkit');
  assert.deepEqual(
    marketplace.plugins.map((p) => [p.name, p.source]),
    plugins.map((name) => [name, `./plugins/${name}`]),
  );
});

// Plugins track commits (SPEC section 9), so a missing `version` is the one warning we accept.
const findingsIn = (node) => {
  if (Array.isArray(node)) return node.flatMap(findingsIn);
  if (node === null || typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, value]) =>
    key === 'errors' || key === 'warnings' ? value : findingsIn(value),
  );
};

const findingsOf = (report) => findingsIn(report).filter((finding) => !/(^|\W)version$/.test(finding.path ?? ''));

const validate = (path) =>
  new Promise((resolve) => {
    execFile('claude', ['plugin', 'validate', '--json', fileURLToPath(new URL(path, root))], (error, stdout) =>
      resolve(JSON.parse(stdout)),
    );
  });

for (const path of ['.', ...plugins.map((name) => `plugins/${name}`)]) {
  test(`Given_${path}_When_validated_Then_claude_reports_nothing_but_the_missing_version`, async () => {
    const report = await validate(path);

    assert.deepEqual(findingsOf(report), []);
  });
}

// An installed plugin is copied on its own, so the loader can only reach Profiles inside its plugin root.
test('Given_the_toolkit_plugin_When_installed_Then_the_Default_Profile_group_ships_inside_it', async () => {
  const group = await readJson('plugins/toolkit/profiles/default/group.json');

  assert.deepEqual(
    group.profiles.map((p) => p.path),
    ['core', 'dotnet', 'go', 'frontend', 'kubernetes', 'bicep'],
  );
});

for (const name of plugins) {
  test(`Given_${name}_When_reading_its_README_Then_it_names_the_plugin_and_has_a_components_table`, async () => {
    const readme = await readFile(new URL(`plugins/${name}/README.md`, root), 'utf8');

    assert.match(readme, new RegExp(`^# ${name}\\b`, 'm'));
    assert.match(readme, /^\| Component \| Kind \| Starts \| Inputs \| Writes \| Example \|$/m);
  });
}

// Claude Code loads every .md in a plugin's agents/ folder as an agent, so docs about agents live elsewhere.
test('Given_the_plugins_When_listing_their_agents_folders_Then_every_markdown_file_is_an_agent_definition', async () => {
  const { readdir } = await import('node:fs/promises');
  const notAgents = [];
  for (const plugin of plugins) {
    const names = await readdir(new URL(`plugins/${plugin}/agents/`, root)).catch(() => []);
    for (const name of names.filter((file) => file.endsWith('.md'))) {
      const text = await readFile(new URL(`plugins/${plugin}/agents/${name}`, root), 'utf8');
      if (!/^---\n[\s\S]*?^name:\s*\S/m.test(text)) notAgents.push(`${plugin}/agents/${name}`);
    }
  }
  assert.deepEqual(notAgents, []);
});
