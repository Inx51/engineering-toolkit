# A feature, page or screen

Frontend features mirror the backend (FE-03): `src/features/{module}/{slice}/`, where `{module}` is the backend Module the feature serves and `{slice}` the capability (e.g. `orders/view-order`, `orders/cancel-order`). Folder and file names follow the framework's convention (kebab-case for TS files, PascalCase for components where the framework expects it).

## Folders

```
src/features/{module}/
  {slice}/
    {component}.{tsx|vue|svelte}     # UI
    {name}.ts                        # logic the component uses, unit-tested
    {name}.test.ts                   # next to the code (TST-05)
  common/                            # only once a second slice of this Module needs the code (MOD-12)
src/common/                          # code every Module uses: the API client, design tokens, layout
```

dependency-cruiser enforces it (`.dependency-cruiser.cjs`): no slice imports another slice, no Module imports another Module (duplicate instead, MOD-16), `common` never imports a feature. A framework with its own routing folder (SvelteKit `src/routes`, Next `app/`) keeps its route files thin: they load data and render a component from `src/features/…`.

## Inside a slice

- **Data**: server data through the framework's data-fetching cache (e.g. TanStack Query, SvelteKit `load`), calling the generated client ([api-client.md](api-client.md)); UI state in the component; a global store only when two or more features share client state (FE-21).
- **Actions from links** (FE-13): show a button only when the resource's `_links` holds its relation (e.g. `cancel`); never repeat the business rule ("only open orders can be cancelled") in the UI.
- **Errors** are handled once in the client layer (FE-12); a form shows the 422 `errors` next to their fields with the shared helper, nothing per feature.
- **Styling** (FE-20): the project's approach (default: the framework's scoped styles); design tokens as CSS custom properties from `src/common/`; no inline styles.
- **Accessibility** (FE-22): semantic elements first (`button`, `nav`, `label` for every input), visible focus, names for icon-only buttons. The e2e axe check fails on serious/critical findings.
- **Text**: no i18n library (FE-23); when translations are needed, the text comes from the CMS the project names.
- **Behind a flag** when it's a new feature (FLG-01): the BFF evaluates the flag and passes it to the page (FE-14); test both states (FLG-07).

## Order of work

1. The e2e test for the user's flow through a page object ([page-object.md](page-object.md)): red.
2. Route + component until the e2e test passes; each piece of logic gets a Vitest test first ([tests.md](tests.md)).
3. If the endpoint is new, regenerate the client from the committed OpenAPI document first; never hand-write a call.
4. Mutation run scoped to the changed files, then lint, type check, `npx depcruise src e2e`.
