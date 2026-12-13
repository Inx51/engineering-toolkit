// The Tool Catalogue (SPEC 7): data in `plugins/toolkit/catalogue/`, read by init, `delivery`, the Scaffolders
// and the hooks' install hints. These tests hold every entry to TLS-01 (pinned version + checksum or digest,
// official link) and keep the recommended tools per cell equal to SPEC 7's table.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access, readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { installHint, loadCatalogue, recommendedFor } from '../plugins/toolkit/hooks/lib/catalogue.mjs';

const root = new URL('../', import.meta.url);
const plugins = new URL('plugins/', root);
const catalogue = loadCatalogue();
const tools = [...catalogue.tools.values()];

const STATUSES = ['default', 'alternative', 'optional', 'opt-in'];
const KINDS = ['release-binary', 'npm', 'nuget', 'dotnet-tool', 'go-install', 'psgallery', 'pypi', 'bundled', 'image'];
const PLATFORMS = ['linux-x64', 'linux-arm64', 'darwin-x64', 'darwin-arm64', 'windows-x64', 'windows-arm64'];
const SHA256 = /^[0-9a-f]{64}$/;
const SHA512_BASE64 = /^[A-Za-z0-9+/]{86}==$/;

// SPEC 7, the first option per cell; K8S-50 adds the validation row.
const RECOMMENDED = {
  'code-rules/dotnet': ['dotnet-analyzers', 'banned-api-analyzers', 'vs-threading-analyzers'],
  'code-rules/go': ['golangci-lint'],
  'code-rules/typescript': ['eslint', 'typescript-eslint', 'eslint-plugin-svelte', 'typescript'],
  'code-rules/bicep': ['bicep'],
  'code-rules/kubernetes': ['kube-linter'],
  'code-rules/cross-stack': ['opengrep'],
  'architecture/dotnet': ['archunitnet'],
  'architecture/go': ['go-arch-lint'],
  'architecture/typescript': ['dependency-cruiser'],
  'architecture/kubernetes': ['conftest'],
  'secrets/cross-stack': ['gitleaks'],
  'vulnerabilities/dotnet': ['nuget-audit'],
  'vulnerabilities/go': ['govulncheck'],
  'vulnerabilities/typescript': ['npm-audit'],
  'vulnerabilities/cross-stack': ['grype', 'syft'],
  'dependency-updates/cross-stack': ['renovate'],
  'iac-policy/bicep': ['psrule-azure'],
  'iac-policy/kubernetes': ['conftest'],
  'validation/kubernetes': ['kustomize', 'kubeconform'],
  'mutation/dotnet': ['stryker-net'],
  'mutation/go': ['gremlins'],
  'mutation/typescript': ['stryker-js'],
  'api-contract/dotnet': ['aspnetcore-openapi', 'oasdiff'],
  'api-contract/go': ['oasdiff'],
  'api-contract/cross-stack': ['oasdiff'],
};

const exists = (url) => access(url).then(() => true, () => false);

const profileIds = async () => {
  const ids = new Set();
  const walk = async (dir) => {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const path = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
      if (entry.isDirectory()) await walk(path);
      else if (entry.name.endsWith('.md')) for (const [, id] of (await readFile(path, 'utf8')).matchAll(/^### ([A-Z0-9]+-\d+) /gm)) ids.add(id);
    }
  };
  await walk(new URL('toolkit/profiles/', plugins));
  return ids;
};

test('Given_the_catalogue_When_loading_it_Then_each_tool_file_is_named_after_its_id', async () => {
  const files = await readdir(new URL('toolkit/catalogue/tools/', plugins));

  assert.deepEqual(files.sort(), tools.map((tool) => `${tool.id}.json`).sort());
});

test('Given_SPEC_7_When_asking_for_each_cell_Then_its_first_option_is_the_recommended_one', () => {
  for (const [cell, ids] of Object.entries(RECOMMENDED)) assert.deepEqual(recommendedFor(cell), ids, cell);
  assert.deepEqual(Object.keys(catalogue.cells).sort(), Object.keys(RECOMMENDED).sort());
});

test('Given_the_cells_When_listing_their_options_Then_every_id_is_a_catalogue_tool_and_only_defaults_come_first', () => {
  for (const [cell, options] of Object.entries(catalogue.cells)) {
    for (const id of options.flat()) assert.ok(catalogue.tools.has(id), `${cell}: ${id}`);
    for (const id of options[0]) assert.equal(catalogue.tools.get(id).status, 'default', `${cell}: ${id}`);
  }
  const listed = new Set(Object.values(catalogue.cells).flat(2));
  for (const tool of tools.filter((t) => t.status === 'default' || t.status === 'alternative')) {
    assert.ok(listed.has(tool.id), `${tool.id} is in no cell`);
  }
});

test('Given_each_tool_When_checking_TLS_01_Then_it_has_a_licence_reason_official_link_and_exact_version', () => {
  for (const tool of tools) {
    assert.ok(STATUSES.includes(tool.status), `${tool.id}: status`);
    assert.ok(tool.name && tool.licence && tool.why, `${tool.id}: name, licence, why`);
    assert.match(tool.link, /^https:\/\//, `${tool.id}: link`);
    assert.ok(KINDS.includes(tool.install?.kind), `${tool.id}: install.kind`);
    if (tool.install.kind === 'bundled') continue;
    assert.match(tool.version, /^v?\d+(\.\d+)*([.-][0-9A-Za-z.-]+)?$/, `${tool.id}: exact version`);
    assert.match(tool.released, /^\d{4}-\d{2}-\d{2}$/, `${tool.id}: released`);
  }
});

const INTEGRITY = {
  'release-binary': (install, tool) => {
    assert.ok(install.assets['linux-x64'], `${tool.id}: linux-x64 asset (CI agents)`);
    for (const [platform, asset] of Object.entries(install.assets)) {
      assert.ok(PLATFORMS.includes(platform), `${tool.id}: ${platform}`);
      assert.match(asset.url, /^https:\/\/github\.com\/[^/]+\/[^/]+\/releases\/download\//, `${tool.id}: ${platform} url`);
      assert.ok(asset.url.includes(tool.version.replace(/^v/, '')), `${tool.id}: ${platform} url names the version`);
      assert.match(asset.sha256, SHA256, `${tool.id}: ${platform} sha256`);
    }
  },
  npm: (install, tool) => assert.match(install.integrity, /^sha512-[A-Za-z0-9+/]{86}==$/, `${tool.id}: npm integrity`),
  nuget: (install, tool) => assert.match(install.sha512, SHA512_BASE64, `${tool.id}: nuget sha512`),
  'dotnet-tool': (install, tool) => assert.match(install.sha512, SHA512_BASE64, `${tool.id}: nuget sha512`),
  psgallery: (install, tool) => {
    for (const module of install.modules) assert.match(module.sha512, SHA512_BASE64, `${tool.id}: ${module.name} sha512`);
  },
  pypi: (install, tool) => assert.match(install.sha256, SHA256, `${tool.id}: wheel sha256`),
  // `go install module@version` is checked against the Go checksum database.
  'go-install': (install, tool) => assert.match(install.module, /^[a-z0-9.-]+\.[a-z]+\//, `${tool.id}: module path`),
  bundled: (install, tool) => assert.ok(install.with, `${tool.id}: bundled with`),
  image: () => {},
};

test('Given_each_tool_When_checking_its_install_Then_it_is_pinned_by_checksum_or_digest', () => {
  for (const tool of tools) {
    INTEGRITY[tool.install.kind](tool.install, tool);
    if (tool.install.package !== undefined) assert.ok(tool.install.package, `${tool.id}: package`);
  }
});

test('Given_a_tool_with_an_image_When_checking_it_Then_the_image_is_pinned_by_tag_and_digest', () => {
  for (const tool of tools.filter((t) => t.image || t.install.kind === 'image' || t.run_modes.includes('docker'))) {
    assert.match(tool.image, new RegExp(`:${tool.version.replace(/[.]/g, '\\.')}@sha256:[0-9a-f]{64}$`), `${tool.id}: image`);
  }
});

test('Given_each_tool_When_checking_how_it_runs_Then_its_modes_hook_and_CI_command_are_well_formed', () => {
  for (const tool of tools) {
    assert.ok(tool.run_modes.length > 0 && tool.run_modes.every((m) => ['native', 'docker'].includes(m)), `${tool.id}: run_modes`);
    for (const command of [tool.hook, tool.ci]) {
      assert.ok(command === null || (typeof command === 'string' && command.length > 0), `${tool.id}: hook/ci`);
      assert.doesNotMatch(command ?? '', /:latest\b|@latest\b|@main\b/, `${tool.id}: no floating tags`);
    }
    // The pipeline sets BASE (the commit to compare with) and IMAGE (an image it built); nothing else is filled in.
    assert.doesNotMatch(tool.ci ?? '', /\{[a-z-]+\}/, `${tool.id}: ci has no placeholders`);
    assert.ok(['prepare', 'check', 'image-prepare', 'image'].includes(tool.ci_phase ?? 'check'), `${tool.id}: ci_phase`);
  }
});

test('Given_each_tool_When_checking_its_config_templates_Then_every_path_exists', async () => {
  for (const tool of tools) {
    for (const path of tool.config) assert.ok(await exists(new URL(path, plugins)), `${tool.id}: ${path}`);
  }
});

test('Given_each_tool_When_checking_its_principles_Then_every_ID_is_in_a_Profile', async () => {
  const ids = await profileIds();
  for (const tool of tools) {
    assert.ok(tool.principles.length > 0, `${tool.id}: principles`);
    for (const id of tool.principles) assert.ok(ids.has(id), `${tool.id}: ${id}`);
  }
});

test('Given_the_templates_When_comparing_pinned_versions_Then_the_catalogue_names_the_same_ones', async () => {
  const pkg = JSON.parse(await readFile(new URL('toolkit-frontend/skills/scaffold/templates/package.json', plugins), 'utf8'));
  const props = await readFile(new URL('toolkit-dotnet/skills/scaffold/templates/solution/Directory.Packages.props', plugins), 'utf8');
  for (const tool of tools.filter((t) => t.install.kind === 'npm' && pkg.devDependencies[t.install.package])) {
    assert.equal(tool.version, pkg.devDependencies[tool.install.package], tool.id);
  }
  for (const tool of tools.filter((t) => t.install.kind === 'nuget' && props.includes(`"${t.install.package}"`))) {
    assert.match(props, new RegExp(`Include="${tool.install.package}" Version="${tool.version}"`), tool.id);
  }
});

test('Given_the_rejected_list_When_comparing_it_with_the_tools_Then_none_is_offered_and_each_has_a_reason', () => {
  assert.ok(catalogue.rejected.length > 0);
  for (const { name, reason } of catalogue.rejected) {
    assert.ok(name && reason, name);
    assert.ok(!tools.some((tool) => tool.name.toLowerCase() === name.toLowerCase()), `${name} is rejected but catalogued`);
  }
});

test('Given_a_release_binary_When_building_its_install_hint_Then_it_names_the_version_release_page_and_checksum', () => {
  const hint = installHint('gitleaks');

  assert.match(hint, /gitleaks 8\.30\.1/);
  assert.match(hint, /https:\/\/github\.com\/gitleaks\/gitleaks\/releases\/tag\/v8\.30\.1/);
  assert.match(hint, /sha256/);
});

test('Given_a_package_When_building_its_install_hint_Then_it_names_the_exact_pinned_version', () => {
  assert.match(installHint('eslint'), /eslint@10\.17\.0/);
  assert.match(installHint('govulncheck'), /go install golang\.org\/x\/vuln\/cmd\/govulncheck@v\d/);
});

test('Given_an_unknown_tool_When_building_its_install_hint_Then_it_says_so_without_failing', () => {
  assert.match(installHint('not-a-tool'), /not in the Tool Catalogue/);
});

test('Given_the_catalogue_folder_When_reading_it_from_another_path_Then_the_same_data_loads', () => {
  const other = loadCatalogue(fileURLToPath(new URL('toolkit/catalogue/', plugins)));

  assert.equal(other.tools.size, catalogue.tools.size);
});
