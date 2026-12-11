// Every stack plugin's Opengrep rule (templates/opengrep/{stack}/{name}.yaml, SPEC 8) against its fixture in
// tests/opengrep/{stack}/{name}.*: the line after `// ruleid: {stack}.{name}` must match, the line after
// `// ok: {stack}.{name}` must not. Skipped where opengrep is not installed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const hasOpengrep = spawnSync('opengrep', ['--version'], { encoding: 'utf8' }).status === 0;

const ruleFiles = () =>
  readdirSync(join(repo, 'plugins')).flatMap((plugin) => {
    const opengrep = join(repo, 'plugins', plugin, 'skills/scaffold/templates/opengrep');
    if (!existsSync(opengrep)) return [];
    return readdirSync(opengrep).flatMap((stack) =>
      readdirSync(join(opengrep, stack))
        .filter((file) => extname(file) === '.yaml')
        .map((file) => ({ stack, name: basename(file, '.yaml'), path: join(opengrep, stack, file) })),
    );
  });

const fixtureFor = ({ stack, name }) => {
  const folder = join(repo, 'tests/opengrep', stack);
  const file = existsSync(folder) && readdirSync(folder).find((candidate) => basename(candidate, extname(candidate)) === name);
  return file ? join(folder, file) : undefined;
};

// Line numbers (1-based) that follow each annotation of the given kind for this rule id.
const annotated = (fixture, kind, id) =>
  readFileSync(fixture, 'utf8')
    .split('\n')
    .flatMap((line, index) => (line.trim() === `// ${kind}: ${id}` ? [index + 2] : []));

const matchedLines = (rule, fixture) => {
  const scan = spawnSync('opengrep', ['scan', '--json', '--quiet', '--config', rule, fixture], {
    encoding: 'utf8',
  });
  const output = JSON.parse(scan.stdout);
  assert.deepEqual(output.errors, [], JSON.stringify(output.errors));
  return output.results.map((result) => ({ id: result.check_id, line: result.start.line }));
};

test('Given_the_stack_plugins_When_listing_Opengrep_rules_Then_there_are_some_to_test', () => {
  assert.ok(ruleFiles().length > 0);
});

for (const rule of ruleFiles()) {
  const id = `${rule.stack}.${rule.name}`;

  test(`Given_rule_${id}_When_scanning_its_fixture_Then_it_flags_exactly_the_ruleid_lines`, { skip: !hasOpengrep }, () => {
    const fixture = fixtureFor(rule);
    assert.ok(fixture, `no fixture tests/opengrep/${rule.stack}/${rule.name}.*`);
    const expected = annotated(fixture, 'ruleid', id);
    assert.ok(expected.length > 0 && annotated(fixture, 'ok', id).length > 0, 'fixture needs ruleid and ok cases');

    const found = matchedLines(rule.path, fixture);

    // Opengrep prefixes check_id with the rule file's folder path (plugins.….dotnet.dotnet.no-try-out).
    assert.ok(
      found.every((match) => match.id === id || match.id.endsWith(`.${id}`)),
      `rule ids must end in ${id}: ${JSON.stringify(found)}`,
    );
    assert.deepEqual([...new Set(found.map((match) => match.line))].sort((a, b) => a - b), expected);
  });
}
