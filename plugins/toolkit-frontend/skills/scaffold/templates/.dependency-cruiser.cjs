// FE-03, FE-42: feature boundaries. Code lives in `src/features/{module}/{slice}`, shared code of one Module in
// `src/features/{module}/common`, code every Module may use in `src/common` (e.g. the generated API client).
// A slice uses its own Module's common only once a second slice needs the code (MOD-12); Modules never
// import each other (MOD-16: duplicate instead). A framework with an opinionated structure (e.g. SvelteKit's
// `src/routes`) keeps its own folders; these rules then cover `src/features` and `src/common` beside them.
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'feature-to-other-module',
      comment: 'FE-03, MOD-16: a Module never imports another Module; duplicate the code instead.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/' },
      to: { path: '^src/features/', pathNot: '^src/features/$1/' },
    },
    {
      name: 'slice-to-other-slice',
      comment: 'FE-03, MOD-12: a slice never imports another slice; code two slices need moves to the Module\'s common.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/([^/]+)/', pathNot: '^src/features/[^/]+/common/' },
      to: { path: '^src/features/$1/', pathNot: ['^src/features/$1/$2/', '^src/features/$1/common/'] },
    },
    {
      name: 'common-to-features',
      comment: 'FE-03: src/common serves every Module and never imports one.',
      severity: 'error',
      from: { path: '^src/common/' },
      to: { path: '^src/features/' },
    },
    {
      name: 'module-common-to-slices',
      comment: 'FE-03, MOD-12: a Module\'s common serves its slices and never imports one.',
      severity: 'error',
      from: { path: '^src/features/([^/]+)/common/' },
      to: { path: '^src/features/$1/', pathNot: '^src/features/$1/common/' },
    },
    {
      name: 'no-circular',
      comment: 'Circular imports hide which code depends on which.',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      comment: 'An import that resolves to nothing fails at runtime.',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: ['node_modules'] },
    // Type-only imports count: they couple features as much as value imports do.
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
    },
  },
};
