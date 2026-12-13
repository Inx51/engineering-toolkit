// The Tool Catalogue (SPEC 7): vetted tools per concern x stack, as data in `catalogue/` (one JSON file per tool
// in `tools/`, the options per cell in `cells.json`, rejected tools with reasons in `rejected.json`).
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEFAULT_DIR = fileURLToPath(new URL('../../catalogue/', import.meta.url));

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const withoutComment = ({ $comment, ...rest }) => rest;

/** `{ tools: Map<id, tool>, cells: { 'concern/stack': [[ids], …] }, rejected: [{ name, reason }] }`. */
export const loadCatalogue = (dir = DEFAULT_DIR) => {
  const toolsDir = join(dir, 'tools');
  const tools = readdirSync(toolsDir)
    .filter((file) => file.endsWith('.json'))
    .map((file) => readJson(join(toolsDir, file)));
  return {
    tools: new Map(tools.map((tool) => [tool.id, tool])),
    cells: withoutComment(readJson(join(dir, 'cells.json'))),
    rejected: readJson(join(dir, 'rejected.json')).tools,
  };
};

let cached;
const catalogue = () => (cached ??= loadCatalogue());

/** The first option of a cell: the tools recommended together for that concern and stack. */
export const recommendedFor = (cell) => catalogue().cells[cell]?.[0] ?? [];

// A GitHub release asset URL ends in `/releases/download/{tag}/{file}`; its page is `/releases/tag/{tag}`.
const releasePageOf = (assets) => {
  const [url] = Object.values(assets).map((asset) => asset.url);
  return url.replace(/\/releases\/download\/([^/]+)\/[^/]+$/, '/releases/tag/$1');
};

const HINTS = {
  'release-binary': (tool) =>
    `download it from ${releasePageOf(tool.install.assets)}, check the asset's sha256 against the Tool Catalogue ` +
    `entry \`${tool.id}\`, and put it on the PATH`,
  npm: (tool) => `npm install --save-dev --save-exact ${tool.install.package}@${tool.version}`,
  nuget: (tool) => `add ${tool.install.package} ${tool.version} to Directory.Packages.props`,
  'dotnet-tool': (tool) => `dotnet tool install ${tool.install.package} --version ${tool.version}`,
  'go-install': (tool) => `go install ${tool.install.command}@${tool.version}`,
  psgallery: (tool) =>
    tool.install.modules.map((m) => `Install-PSResource -Name ${m.name} -Version ${m.version} -TrustRepository`).join('; '),
  pypi: (tool) => `pip install --require-hashes ${tool.install.package}==${tool.version} (wheel sha256 ${tool.install.sha256})`,
  bundled: (tool) => `it comes with ${tool.install.with}`,
  image: (tool) => `docker pull ${tool.image}`,
};

/** How to install a catalogued tool at its pinned version, for hooks and skills to show the user (TLS-02, TLS-07). */
export const installHint = (id) => {
  const tool = catalogue().tools.get(id);
  if (tool === undefined) return `${id} is not in the Tool Catalogue`;
  return `${tool.name} ${tool.version ?? ''}: ${HINTS[tool.install.kind](tool)}`.replace(/ {2}/g, ' ');
};
