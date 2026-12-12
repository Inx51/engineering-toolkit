// The frontend templates (`package.json` dev dependencies, `tsconfig.json`, `eslint.config.js`,
// `.dependency-cruiser.cjs`, `vitest.config.ts`, `stryker.config.json`) check a real TypeScript project: clean code passes, each enforced rule fails its
// own copy. The template's pinned dev dependencies are installed from npm once into a cache folder (user
// approved 2026-12-12); skipped without npm or network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templates = fileURLToPath(new URL('../plugins/toolkit-frontend/skills/scaffold/templates/', import.meta.url));
const templatePackage = readFileSync(join(templates, 'package.json'), 'utf8');

// One install per set of pinned versions; fixture projects live inside it, so Node finds the packages.
const toolsHome = join(tmpdir(), `toolkit-frontend-tools-${createHash('sha256').update(templatePackage).digest('hex').slice(0, 12)}`);

const install = () => {
  if (existsSync(join(toolsHome, 'node_modules/.bin/eslint'))) return true;
  mkdirSync(toolsHome, { recursive: true });
  const { devDependencies } = JSON.parse(templatePackage);
  writeFileSync(join(toolsHome, 'package.json'), JSON.stringify({ private: true, type: 'module', devDependencies }));
  const result = spawnSync('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts'], { cwd: toolsHome, encoding: 'utf8' });
  return result.status === 0;
};

const skip = install() ? false : 'npm install of the template dev dependencies failed (offline?)';

const write = (root, path, content) => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), content);
};

const tool = (root, name, ...args) => spawnSync(join(toolsHome, 'node_modules/.bin', name), args, { cwd: root, encoding: 'utf8' });

const clean = {
  'src/common/api/client.ts': `export interface Order {
  readonly id: string;
  readonly total: number;
}

export async function fetchOrder(id: string, signal: AbortSignal): Promise<Order> {
  const response = await fetch(\`/api/v1/orders/\${encodeURIComponent(id)}\`, { signal });
  return (await response.json()) as Order;
}
`,
  'src/features/orders/common/format-total.ts': `export function formatTotal(total: number): string {
  return total.toFixed(2);
}
`,
  'src/features/orders/view-order/order-summary.ts': `import { fetchOrder } from '../../../common/api/client.js';
import { formatTotal } from '../common/format-total.js';

export async function orderSummary(id: string, signal: AbortSignal): Promise<string> {
  const order = await fetchOrder(id, signal);
  return \`Order \${order.id}: \${formatTotal(order.total)}\`;
}
`,
  'src/features/orders/list-orders/order-line.ts': `import type { Order } from '../../../common/api/client.js';
import { formatTotal } from '../common/format-total.js';

export function orderLine(order: Order): string {
  return \`\${order.id} \${formatTotal(order.total)}\`;
}
`,
  'src/features/payments/pay-order/pay-label.ts': `// eslint-disable-next-line complexity -- the price bands read as one table; splitting them hides it
export function payLabel(total: number): string {
  if (total === 0) {
    return 'Free';
  }
  if (total < 10) {
    return 'Pay a little';
  }
  if (total < 100) {
    return 'Pay';
  }
  return 'Pay a lot';
}
`,
  'e2e/pages/orders-page.ts': `import type { Locator, Page } from '@playwright/test';

export class OrdersPage {
  readonly heading: Locator;

  constructor(private readonly page: Page) {
    this.heading = page.getByRole('heading', { name: 'Orders' });
  }

  async open(): Promise<void> {
    await this.page.goto('/orders');
  }
}
`,
  'e2e/orders.spec.ts': `import { expect, test } from '@playwright/test';
import { OrdersPage } from './pages/orders-page.js';

test('Given_orders_When_the_orders_page_opens_Then_the_heading_shows', async ({ page }) => {
  const orders = new OrdersPage(page);

  await orders.open();

  await expect(orders.heading).toBeVisible();
});
`,
};

const project = (changes = {}) => {
  const root = mkdtempSync(join(toolsHome, 'project-'));
  write(root, 'package.json', JSON.stringify({ name: 'frontend', private: true, type: 'module' }));
  for (const file of ['tsconfig.json', 'eslint.config.js', '.dependency-cruiser.cjs', 'vitest.config.ts', 'stryker.config.json']) {
    cpSync(join(templates, file), join(root, file));
  }
  for (const [path, content] of Object.entries({ ...clean, ...changes })) write(root, path, content);
  return root;
};

const output = (result) => `${result.stdout}\n${result.stderr}`;

test('Given_the_template_package_When_reading_it_Then_every_dev_dependency_is_pinned', () => {
  const { devDependencies } = JSON.parse(templatePackage);

  for (const [name, version] of Object.entries(devDependencies)) {
    assert.match(version, /^\d+\.\d+\.\d+$/, `${name} is not pinned: ${version}`);
  }
});

test('Given_clean_code_When_linted_type_checked_and_cruised_Then_all_pass', { skip }, () => {
  const root = project();

  for (const [name, ...args] of [['eslint', '.'], ['tsc', '--noEmit', '-p', '.'], ['depcruise', 'src', 'e2e']]) {
    const result = tool(root, name, ...args);
    assert.equal(result.status, 0, `${name}: ${output(result)}`);
  }
});

const branches = (count) =>
  Array.from({ length: count }, (_, index) => `  if (value === ${index}) {\n    return '${index}';\n  }\n`).join('');

const longBody = Array.from({ length: 26 }, (_, index) => `  const line${index} = ${index};`).join('\n');

const eslintViolations = {
  'complexity over 3 (STR-01)': [
    'src/features/orders/view-order/label.ts',
    `export function label(value: number): string {\n${branches(3)}  return 'many';\n}\n`,
    'complexity',
  ],
  'a function body over 25 lines (STR-03)': [
    'src/features/orders/view-order/long.ts',
    `export function long(): number {\n${longBody}\n  return line0 + line25;\n}\n`,
    'max-lines-per-function',
  ],
  'a file over 300 lines (STR-04)': [
    'src/features/orders/view-order/big.ts',
    Array.from({ length: 301 }, (_, index) => `export const value${index} = ${index};`).join('\n') + '\n',
    'max-lines',
  ],
  'a disable comment without a reason (STR-15)': [
    'src/features/orders/view-order/reasonless.ts',
    `export function reasonless(value: unknown): string {\n  // eslint-disable-next-line @typescript-eslint/no-base-to-string\n  return String(value);\n}\n`,
    'eslint-comments/require-description',
  ],
  'an unused disable comment (FE-42)': [
    'src/features/orders/view-order/unused.ts',
    `// eslint-disable-next-line complexity -- left over\nexport const unused = 1;\n`,
    'Unused eslint-disable directive',
  ],
  'an explicit any (FE-01)': [
    'src/features/orders/view-order/loose.ts',
    `export function loose(value: any): unknown {\n  return value;\n}\n`,
    '@typescript-eslint/no-explicit-any',
  ],
  'a floating promise (STR-11)': [
    'src/features/orders/view-order/floating.ts',
    `export function floating(): void {\n  fetch('/api/v1/orders');\n}\n`,
    '@typescript-eslint/no-floating-promises',
  ],
  'an i18n library (FE-23)': [
    'src/features/orders/view-order/translated.ts',
    `import i18next from 'i18next';\n\nexport const translated: unknown = i18next;\n`,
    'FE-23',
  ],
  'a flag SDK in the browser (FE-14)': [
    'src/features/orders/view-order/flagged.ts',
    `import { OpenFeature } from '@openfeature/web-sdk';\n\nexport const flagged: unknown = OpenFeature;\n`,
    'FE-14',
  ],
  'a token in browser storage (FE-10)': [
    'src/features/orders/view-order/stored.ts',
    `export function store(token: string): void {\n  localStorage.setItem('token', token);\n}\n`,
    'FE-10',
  ],
  'a CSS locator in a page object (FE-41)': [
    'e2e/pages/raw-page.ts',
    `import type { Locator, Page } from '@playwright/test';\n\nexport function button(page: Page): Locator {\n  return page.locator('.submit');\n}\n`,
    'playwright/no-raw-locators',
  ],
};

for (const [situation, [path, content, rule]] of Object.entries(eslintViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_linted_Then_eslint_fails`, { skip }, () => {
    const root = project({ [path]: content });

    const result = tool(root, 'eslint', path);

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(rule.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')));
  });
}

test('Given_complex_code_in_tests_When_linted_Then_complexity_is_not_counted', { skip }, () => {
  const path = 'src/features/orders/view-order/label.test.ts';
  const root = project({ [path]: `export function label(value: number): string {\n${branches(5)}  return 'many';\n}\n` });

  const result = tool(root, 'eslint', path);

  assert.equal(result.status, 0, output(result));
});

const typeViolations = {
  'an implicit any (FE-01 strict)': ['src/common/implicit.ts', 'export function implicit(value) {\n  return value;\n}\n', 'TS7006'],
  'an unchecked index access (FE-01 strict)': [
    'src/common/first.ts',
    'export function first(values: number[]): number {\n  return values[0] + 1;\n}\n',
    'TS2532',
  ],
};

for (const [situation, [path, content, code]] of Object.entries(typeViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_type_checked_Then_tsc_fails`, { skip }, () => {
    const root = project({ [path]: content });

    const result = tool(root, 'tsc', '--noEmit', '-p', '.');

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(code));
  });
}

const boundaryViolations = {
  'a feature importing another Module (FE-03, MOD-16)': [
    'src/features/payments/pay-order/order-total.ts',
    `import { formatTotal } from '../../orders/common/format-total.js';\n\nexport const orderTotal = formatTotal;\n`,
    'feature-to-other-module',
  ],
  'a slice importing another slice (FE-03, MOD-12)': [
    'src/features/orders/list-orders/summary.ts',
    `import { orderSummary } from '../view-order/order-summary.js';\n\nexport const summary = orderSummary;\n`,
    'slice-to-other-slice',
  ],
  'common importing a feature (FE-03)': [
    'src/common/api/labels.ts',
    `import { payLabel } from '../../features/payments/pay-order/pay-label.js';\n\nexport const labels = [payLabel];\n`,
    'common-to-features',
  ],
  "a Module's common importing a slice (FE-03, MOD-12)": [
    'src/features/orders/common/lines.ts',
    `import { orderLine } from '../list-orders/order-line.js';\n\nexport const lines = [orderLine];\n`,
    'module-common-to-slices',
  ],
  'a circular import': [
    'src/common/api/cycle-a.ts',
    `import { b } from './cycle-b.js';\n\nexport const a = (): string => b();\n`,
    'no-circular',
    { 'src/common/api/cycle-b.ts': `import { a } from './cycle-a.js';\n\nexport const b = (): string => a();\n` },
  ],
};

for (const [situation, [path, content, rule, extra = {}]] of Object.entries(boundaryViolations)) {
  test(`Given_${situation.replaceAll(' ', '_')}_When_cruised_Then_dependency_cruiser_fails`, { skip }, () => {
    const root = project({ [path]: content, ...extra });

    const result = tool(root, 'depcruise', 'src', 'e2e');

    assert.notEqual(result.status, 0, output(result));
    assert.match(output(result), new RegExp(rule));
  });
}

// Unit tests (Vitest) and mutation testing (StrykerJS) with the Profile's commands.
const hooks = fileURLToPath(new URL('../plugins/toolkit/hooks/', import.meta.url));
const frontendSettings = JSON.parse(readFileSync(fileURLToPath(new URL('../plugins/toolkit/profiles/default/frontend/settings.json', import.meta.url)), 'utf8'));
const mutationCommand = frontendSettings.mutation_gate.commands.frontend;

const discount = `export function discount(total: number): number {
  if (total >= 100) {
    return total * 0.1;
  }
  return 0;
}
`;

const strongTests = `import { describe, expect, it } from 'vitest';
import { discount } from './discount.js';

describe('discount', () => {
  it('Given_a_total_of_100_When_discounted_Then_ten_percent_is_off', () => {
    expect(discount(100)).toBe(10);
  });

  it('Given_a_total_under_100_When_discounted_Then_nothing_is_off', () => {
    expect(discount(99.99)).toBe(0);
  });
});
`;

const weakTests = `import { expect, it } from 'vitest';
import { discount } from './discount.js';

it('Given_a_total_When_discounted_Then_a_number_comes_back', () => {
  expect(typeof discount(150)).toBe('number');
});
`;

const unitProject = (tests) =>
  project({
    'src/features/orders/common/discount.ts': discount,
    'src/features/orders/common/discount.test.ts': tests,
  });

// The Profile's mutation command scoped to the changed file, as the skills tell the agent to run it
// (StrykerJS has no --since; a first incremental run would mutate every file). Run with the installed
// binaries, which npx resolves too.
const changedFile = 'src/features/orders/common/discount.ts';
const scopedMutationCommand = `${mutationCommand} --mutate ${changedFile}`;

const mutate = (root) => {
  const [, name, ...args] = scopedMutationCommand.split(' ');
  return tool(root, name, ...args);
};

// The TDD gate records a run of `command` from its real output; returns the session state it wrote.
const recorded = (root, command, stdout) => {
  mkdirSync(join(root, '.toolkit/cache'), { recursive: true });
  writeFileSync(join(root, '.toolkit/cache/settings.json'), JSON.stringify({
    tdd_gate: { enabled: true, refactor_marker: 'tdd:refactor', ...frontendSettings.tdd_gate },
    mutation_gate: { enabled: true, threshold: 80, scope: 'unit', commands: frontendSettings.mutation_gate.commands },
  }));
  const event = { session_id: 's1', cwd: root, tool_name: 'Bash', tool_input: { command }, tool_response: { stdout } };
  const result = spawnSync('node', [join(hooks, 'tdd-gate.mjs'), 'record'], { input: JSON.stringify(event), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(readFileSync(join(root, '.toolkit/cache/tdd/s1.json'), 'utf8'));
};

const recordedScore = (root, stdout) => recorded(root, scopedMutationCommand, stdout).mutation?.score;

test('Given_unit_and_e2e_tests_When_vitest_runs_Then_only_the_unit_tests_run', { skip }, () => {
  const root = unitProject(strongTests);

  const result = tool(root, 'vitest', 'run');

  assert.equal(result.status, 0, output(result));
  assert.match(output(result), /Test Files\s+1 passed \(1\)/);
  assert.equal(recorded(root, 'npx vitest run', result.stdout).phase, 'green');
});

test('Given_a_failing_unit_test_When_vitest_runs_Then_the_gate_records_red', { skip }, () => {
  const root = unitProject(strongTests.replace('toBe(10)', 'toBe(11)'));

  const result = tool(root, 'vitest', 'run');

  assert.notEqual(result.status, 0, output(result));
  assert.equal(recorded(root, 'npx vitest run', result.stdout).phase, 'red');
});

test('Given_strong_tests_When_the_mutation_command_runs_Then_it_passes_and_the_gate_reads_the_score', { skip, timeout: 300_000 }, () => {
  const root = unitProject(strongTests);

  const result = mutate(root);

  assert.equal(result.status, 0, output(result));
  assert.ok(recordedScore(root, result.stdout) >= 80, output(result));
});

test('Given_weak_tests_When_the_mutation_command_runs_Then_it_fails_below_80_and_the_gate_reads_the_score', { skip, timeout: 300_000 }, () => {
  const root = unitProject(weakTests);

  const result = mutate(root);

  assert.notEqual(result.status, 0, output(result));
  assert.ok(recordedScore(root, result.stdout) < 80, output(result));
});

// The Scaffolder's page-object recipe: its examples lint and type-check with the templates.
const recipe = readFileSync(fileURLToPath(new URL('../plugins/toolkit-frontend/skills/scaffold/references/page-object.md', import.meta.url)), 'utf8');
const [pageObjectExample, specExample] = [...recipe.matchAll(/```ts\n([\s\S]*?)```/g)].map((match) => match[1]);

// Until @axe-core/playwright is installed, the spec is checked without its axe lines.
const withoutAxe = (spec) =>
  spec.replace(/^import AxeBuilder.*\n/m, '').replace(/^ {2}const \{ violations \}.*\n^ {2}expect\(violations.*\n/m, '');

test('Given_the_page_object_recipe_When_its_examples_are_linted_and_type_checked_Then_both_pass', { skip }, () => {
  const root = project({ 'e2e/pages/order-page.ts': pageObjectExample, 'e2e/order.spec.ts': withoutAxe(specExample) });

  for (const [name, ...args] of [['eslint', 'e2e'], ['tsc', '--noEmit', '-p', '.']]) {
    const result = tool(root, name, ...args);
    assert.equal(result.status, 0, `${name}: ${output(result)}`);
  }
});
