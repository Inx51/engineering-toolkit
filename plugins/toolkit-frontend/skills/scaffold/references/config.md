# The frontend config

Committed config is the enforcement (TLS-05). The templates are in `${CLAUDE_SKILL_DIR}/templates/`; they go into the frontend's root (the folder holding `package.json`). "The toolkit's config" (or "lint config") means every template below, `.dependency-cruiser.cjs` and the test config included; leave one out only when the user narrows the request (e.g. "just ESLint").

## What goes where

| Template | Enforces |
|---|---|
| `package.json` | not copied: merge its `scripts` and `devDependencies` (exact versions) into the frontend's `package.json`; leave out its `$comment` |
| `tsconfig.json` | TypeScript strict plus `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `noImplicitOverride`, unused locals/parameters (FE-01). A framework that generates its own tsconfig (SvelteKit's `.svelte-kit/tsconfig.json`, Angular's) is extended instead: keep its settings and add these `compilerOptions` |
| `eslint.config.js` | typescript-eslint `strictTypeChecked` (FE-01); complexity 3 (STR-01), 25-line function bodies (STR-03), 300-line files (STR-04); no floating promises (STR-11); disable comments need a reason, unused ones are errors (STR-15, FE-42); i18n libraries banned (FE-23), browser flag SDKs banned (FE-14), `localStorage`/`sessionStorage` banned (FE-10); Playwright recommended + `no-raw-locators` in `e2e/` (FE-41) |
| `.dependency-cruiser.cjs` | feature boundaries: no cross-Module imports, no slice-to-slice imports, commons never import features, no cycles, nothing unresolvable (FE-03, MOD-12, MOD-16) |
| `vitest.config.ts` | unit tests in `src/` only, never `e2e/`; mocks, globals and env restored (FE-40, TST-10). A framework merges these `test` settings into its Vite config |
| `stryker.config.json` | StrykerJS with the vitest runner and TypeScript checker, break at 80 (TST-11, FE-42) |

Also make sure `.toolkit/.gitignore` exists and contains `cache/`, and `.gitignore` holds `reports/`, `.stryker-tmp/`, `playwright-report/`, `test-results/`.

## Adding the framework

The templates are framework-neutral. With the framework the project names, also:

- ESLint: add its flat config after `typescript` (e.g. `eslint-plugin-svelte`'s `configs.recommended`, `eslint-plugin-vue`'s `flat/recommended`, `eslint-plugin-react` + `eslint-plugin-react-hooks`), and its inline-style rule for FE-20 (e.g. `react/forbid-dom-props` with `style`). For `.svelte`/`.vue` files, give the parser `extraFileExtensions` and widen `files` globs.
- Type check: the framework's checker where it has one (`svelte-check`, `vue-tsc`) in the `typecheck` script.
- StrykerJS: keep the `mutate` globs matching the framework's file types.

## Rules

- **Never overwrite a file that exists.** Compare it with the template and show the user the settings it lacks; add them only after a yes. An existing repo may defer a rule instead (TLS-08): that answer goes into the project Profile with its reason.
- The templates were tested with the exact versions in the template `package.json` (ESLint 10, typescript-eslint 8, TypeScript 6.0, dependency-cruiser 18, Vitest 5, StrykerJS 10, Playwright 1.66, @axe-core/playwright 4.14). TypeScript stays below 6.1 until typescript-eslint supports newer; let Renovate move the rest (DLV-13).
- After copying, run `npx eslint .`, the type check and `npx depcruise src e2e`. An existing codebase may now fail on many rules: list the counts per rule and ask whether to fix, or defer per rule (TLS-08). Don't fix a whole codebase unasked.
- A project Profile that retires a principle also removes what enforces it: the ESLint rule or ban list entry, or the dependency-cruiser rule, with the reason as a comment.
