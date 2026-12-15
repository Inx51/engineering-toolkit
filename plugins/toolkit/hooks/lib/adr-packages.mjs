// What the ADR prompt (SPEC 6.9) compares: the package ids in a manifest, the packages an install command adds,
// and each ecosystem's family rule. Ids are bare (no version); `covers` entries are `<ecosystem>:<id>`.

// ---- Manifests

const nugetPackages = (text) => [...text.matchAll(/<Package(?:Reference|Version)\s+Include="([^"]+)"/g)].map((m) => m[1]);

const DEPENDENCY_KEYS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];

const parsedJson = (text) => {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
};

const npmPackages = (text) => {
  const manifest = parsedJson(text);
  return DEPENDENCY_KEYS.flatMap((key) => Object.keys(manifest[key] ?? {}));
};

const goPackages = (text) => {
  const single = [...text.matchAll(/^require\s+(\S+)\s+v\S+/gm)].map((m) => m[1]);
  const blocks = [...text.matchAll(/^require\s*\(([\s\S]*?)^\)/gm)].flatMap((m) => [...m[1].matchAll(/^\s*(\S+)\s+v\S+/gm)].map((r) => r[1]));
  return [...single, ...blocks];
};

/** `FROM [--flag…] image[:tag][@digest] [AS name]`; earlier stages, `scratch` and `${ARG}` images are no new image. */
const imagePackages = (text) => {
  const stages = new Set();
  const images = [];
  for (const [, reference, stage] of text.matchAll(/^FROM\s+(?:--\S+\s+)*(\S+)(?:\s+AS\s+(\S+))?/gim)) {
    const image = reference.replace(/@.*$/, '').replace(/:[^/:]+$/, '');
    if (!stages.has(reference.toLowerCase()) && image !== 'scratch' && !image.includes('$')) images.push(image);
    if (stage) stages.add(stage.toLowerCase());
  }
  return images;
};

const MANIFEST_READERS = { nuget: nugetPackages, npm: npmPackages, go: goPackages, image: imagePackages };

/** The package ids a manifest of the ecosystem names, in order, without duplicates. */
export const packagesIn = (ecosystem, text) => [...new Set(MANIFEST_READERS[ecosystem]?.(text ?? '') ?? [])];

// ---- Families

const NUGET_VENDORS = new Set(['Microsoft', 'System', 'Azure', 'AWSSDK', 'Google']);

const nugetFamily = (id) => {
  const parts = id.split('.');
  return parts.slice(0, NUGET_VENDORS.has(parts[0]) ? 2 : 1).join('.');
};

const npmFamily = (id) => {
  if (id.startsWith('@types/')) return id.slice('@types/'.length).replace('__', '/');
  return id.startsWith('@') ? id.split('/')[0] : id;
};

const goFamily = (id) => id.split('/').slice(0, 3).join('/');

const FAMILIES = { nuget: nugetFamily, npm: npmFamily, go: goFamily, image: (id) => id };

/** The family a package belongs to: a package of a family already in use needs no ADR. */
export const familyOf = (ecosystem, id) => FAMILIES[ecosystem](id);

// ---- Install commands

/** The command's simple commands, quoted text removed so `echo "npm install x"` names nothing. */
const segmentsOf = (command) =>
  command.replace(/"[^"]*"|'[^']*'/g, '""').split(/&&|\|\||[;|\n]/).map((part) => part.trim().split(/\s+/).filter(Boolean));

/** The arguments after a flag-free prefix; flags and the values of `valueFlags` dropped. */
const operandsAfter = (tokens, at, valueFlags) => {
  const operands = [];
  for (let i = at; i < tokens.length; i += 1) {
    if (valueFlags.has(tokens[i])) i += 1;
    else if (!tokens[i].startsWith('-')) operands.push(tokens[i]);
  }
  return operands;
};

const NUGET_VALUE_FLAGS = new Set(['-v', '--version', '-s', '--source', '-f', '--framework', '--package-directory', '--project']);

/** Where the package id starts: `dotnet add [<project>] package <id>` or `dotnet package add <id>`; -1 for neither. */
const nugetIdAt = (tokens) => {
  if (tokens[1] === 'package') return tokens[2] === 'add' ? 3 : -1;
  const at = tokens.indexOf('package');
  return tokens[1] === 'add' && at > 1 ? at + 1 : -1;
};

const nugetInstalls = (tokens) => {
  const at = tokens[0] === 'dotnet' ? nugetIdAt(tokens) : -1;
  return at < 0 ? [] : operandsAfter(tokens, at, NUGET_VALUE_FLAGS).slice(0, 1);
};

const NPM_TOOLS = { npm: ['install', 'i', 'add'], pnpm: ['add'], yarn: ['add'], bun: ['add'] };
const NPM_VALUE_FLAGS = new Set(['--registry', '--tag', '-w', '--workspace', '--filter']);

const npmName = (spec) => spec.replace(/^(@?[^@]+)@.*$/, '$1');

const npmInstalls = (tokens) => {
  if (!NPM_TOOLS[tokens[0]]?.includes(tokens[1])) return [];
  return operandsAfter(tokens, 2, NPM_VALUE_FLAGS).map(npmName);
};

const goInstalls = (tokens) => {
  if (tokens[0] !== 'go' || tokens[1] !== 'get') return [];
  return operandsAfter(tokens, 2, new Set()).filter((spec) => !/^[./]/.test(spec)).map((spec) => spec.replace(/@.*$/, ''));
};

const INSTALLERS = { nuget: nugetInstalls, npm: npmInstalls, go: goInstalls };

/** The packages the command adds, for the enabled ecosystems. */
export const installedBy = (command, ecosystems) =>
  segmentsOf(command).flatMap((tokens) =>
    ecosystems.filter((ecosystem) => INSTALLERS[ecosystem]).flatMap((ecosystem) => INSTALLERS[ecosystem](tokens).map((id) => ({ ecosystem, id }))),
  );
