// The plugin repo's own CI checks (SPEC 8, step 11): every README names every component, every principle's Check
// names a row of the enforcement table or the Reviewer, and every skill has an eval suite (the suites themselves run
// with `claude plugin eval` in the evals workflow).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const pluginsDir = join(root, 'plugins');
const plugins = (await readdir(pluginsDir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);

const dirsIn = async (path) =>
  existsSync(path) ? (await readdir(path, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name) : [];

const filesIn = async (path, suffix) => (existsSync(path) ? (await readdir(path)).filter((f) => f.endsWith(suffix)) : []);

const hookScripts = async (plugin) => {
  const path = join(pluginsDir, plugin, 'hooks/hooks.json');
  if (!existsSync(path)) return [];
  return [...new Set([...(await readFile(path, 'utf8')).matchAll(/hooks\/([\w-]+\.mjs)/g)].map((m) => m[1]))];
};

const componentsTable = (readme) => readme.split('\n').filter((line) => line.startsWith('| ')).join('\n');

for (const plugin of plugins) {
  test(`Given_${plugin}_When_reading_its_README_Then_every_skill_agent_and_hook_is_in_the_components_table`, async () => {
    const table = componentsTable(await readFile(join(pluginsDir, plugin, 'README.md'), 'utf8'));
    const skills = await dirsIn(join(pluginsDir, plugin, 'skills'));
    const agents = await filesIn(join(pluginsDir, plugin, 'agents'), '.md');
    const hooks = await hookScripts(plugin);

    const missing = [
      ...skills.filter((name) => !table.includes(`skills/${name}/`) && !table.includes(`\`${name}\``)).map((n) => `skill ${n}`),
      ...agents.filter((file) => !table.includes(`agents/${file}`)).map((f) => `agent ${f}`),
      ...hooks.filter((file) => !table.includes(`hooks/${file}`)).map((f) => `hook ${f}`),
    ];
    assert.deepEqual(missing, []);
  });

  test(`Given_${plugin}_When_listing_its_evals_Then_every_skill_has_a_trigger_and_a_near_miss_case`, async () => {
    const skills = await dirsIn(join(pluginsDir, plugin, 'skills'));
    const cases = await dirsIn(join(pluginsDir, plugin, 'evals'));

    const missing = skills.flatMap((name) =>
      ['triggers', 'near-miss'].filter((kind) => !cases.some((c) => c.startsWith(`${name}-${kind}`))).map((kind) => `${name}-${kind}`),
    );
    assert.deepEqual(missing, []);
  });
}

// ---- Check → enforcement table

const principlesIn = async (dir) => {
  const found = [];
  for (const entry of await readdir(dir, { recursive: true })) {
    if (!entry.endsWith('.md')) continue;
    const text = await readFile(join(dir, entry), 'utf8');
    for (const block of text.split(/^### /m).slice(1)) {
      const id = block.match(/^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*-\d+)\b/)?.[1];
      const check = block.match(/^Check: (.*)$/m)?.[1];
      if (id) found.push({ id, check, file: entry });
    }
  }
  return found;
};

const enforcementTable = async () => {
  const spec = await readFile(join(root, 'docs/SPEC.md'), 'utf8');
  const section = spec.slice(spec.indexOf('## 8. Enforcement table'), spec.indexOf('\n---', spec.indexOf('## 8. Enforcement table')));
  const rows = section.split('\n').filter((line) => line.startsWith('| ') && !line.startsWith('| Mechanism') && !line.startsWith('|---'));
  return new Set(rows.flatMap((row) => [...row.split('|').at(-2).matchAll(/\b[A-Z][A-Z0-9]*-\d+\b/g)].map((m) => m[0])));
};

// The Reviewer alone ("Reviewer.", "Reviewer (judgment list).", "Reviewer flags …") or nothing to check ("—").
// A `;` inside parentheses is part of a note, not a second mechanism.
const reviewerOnly = (check) => check === '—' || check === '—.' || (/^Reviewer\b/.test(check) && !check.replace(/\([^)]*\)/g, '').includes(';'));

test('Given_the_Default_Profiles_When_reading_each_Check_Then_every_tool_checked_principle_is_in_the_enforcement_table', async () => {
  const principles = await principlesIn(join(pluginsDir, 'toolkit/profiles/default'));
  const table = await enforcementTable();

  const noCheck = principles.filter((p) => p.check === undefined).map((p) => p.id);
  const unlisted = principles.filter((p) => p.check !== undefined && !reviewerOnly(p.check) && !table.has(p.id)).map((p) => `${p.id}: ${p.check}`);
  assert.deepEqual(noCheck, []);
  assert.deepEqual(unlisted, []);
});

test('Given_the_enforcement_table_When_reading_its_principles_Then_each_exists_in_the_Default_Profiles', async () => {
  const ids = new Set((await principlesIn(join(pluginsDir, 'toolkit/profiles/default'))).map((p) => p.id));

  assert.deepEqual([...(await enforcementTable())].filter((id) => !ids.has(id)), []);
});

// ---- CI tools from the Tool Catalogue

const installScript = join(root, 'scripts/ci-install-tools.mjs');
const catalogued = (id) => JSON.parse(readFileSync(join(pluginsDir, `toolkit/catalogue/tools/${id}.json`), 'utf8'));
const escapedRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

test('Given_tool_ids_When_printing_the_CI_install_script_Then_each_is_installed_from_its_catalogue_pin', () => {
  const result = spawnSync('node', [installScript, 'gitleaks', 'govulncheck'], { encoding: 'utf8' });

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, new RegExp(`echo "${catalogued('gitleaks').install.assets['linux-x64'].sha256}  `));
  assert.match(result.stdout, /^sha256sum -c /m);
  assert.match(result.stdout, new RegExp(`^go install \\S+@${escapedRe(catalogued('govulncheck').version)}$`, 'm'));
  assert.match(result.stdout, /GITHUB_PATH/);
  assert.equal(spawnSync('bash', ['-n'], { input: result.stdout }).status, 0);
});

test('Given_an_id_not_in_the_catalogue_When_printing_the_CI_install_script_Then_it_fails_naming_it', () => {
  const result = spawnSync('node', [installScript, 'no-such-tool'], { encoding: 'utf8' });

  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /no-such-tool/);
});
