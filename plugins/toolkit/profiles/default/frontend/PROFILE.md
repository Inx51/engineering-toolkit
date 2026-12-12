# Profile: frontend

How the `core` principles are carried out in browser frontends. The framework is never assumed: it is a project Profile answer (asked by `/toolkit:init` or detected: e.g. React, Vue, Angular, Svelte, Blazor, Razor); these principles are framework-neutral. Read after `core`.

## Choice and tooling

### FE-01 Framework from the project, TypeScript strict
Tier: Default
Use the framework the project names. JS frontends: TypeScript in strict mode, the framework's standard build tool (e.g. Vite), the package manager the lockfile shows, lockfile committed.
Why: no framework churn; reproducible installs.
Check: `tsconfig.json` strict; Reviewer.
Source: 23

### FE-02 Location
Tier: Default
A non-.NET frontend lives in `./src/Modules/Frontend`; a .NET frontend (e.g. Blazor, Razor) in `./src/Modules/{ProjectName}`; each with its own Dockerfile and Kubernetes Host folder. With micro frontends (the user says so), each belongs to an existing Module or is its own Module, by cohesion.
Why: the frontend is a deployable like any Host, grouped with the Modules it serves.
Check: Reviewer.
Source: 23 (amended by 11)

### FE-03 Feature folders mirroring the backend
Tier: Default
`features/{module}/{feature}` + `common/`, duplication over sharing (MOD-16); a framework with an opinionated structure uses that instead.
Why: frontend and backend features line up.
Check: dependency-cruiser rules; Reviewer.
Source: 23

## Serving and API

### FE-10 Backend-for-frontend, one origin
Tier: Default
A BFF holds the session and attaches tokens when proxying; one origin, no CORS. SPA → a small BFF Host (e.g. .NET + YARP) serving the static build; SSR framework (e.g. Next, Nuxt, SvelteKit) → its server is the BFF. The session lives in an encrypted (chunked) cookie; a server-side store only when the user asks. Never tokens in browser storage.
Why: tokens never reach JavaScript; SEC-09 stays simple.
Check: ESLint (no `localStorage` / `sessionStorage`); Reviewer (security section).
Source: 20, 23 (amended by 11)

### FE-11 Generated API client
Tier: Default
The API client is generated from the committed OpenAPI documents (e.g. openapi-typescript); a stale client fails the build.
Why: the frontend can't drift from the API contract (API-06).
Check: build step.
Source: 23

### FE-12 Errors handled once
Tier: Default
ProblemDetails are handled once, in the API client layer: 422 `errors` shown next to their fields; other errors show a generic message with the `traceId`.
Why: consistent error UX; support can find the trace (OBS-05).
Check: Reviewer.
Source: 23

### FE-13 Actions come from links
Tier: Default
With HAL APIs, available actions come from `_links`; business rules aren't repeated in the UI.
Why: implements API-13.
Check: Reviewer.
Source: 23

### FE-14 Flags evaluated in the BFF
Tier: Default
Feature flags are evaluated in the BFF on the server and passed to the page; no flag SDK in the browser.
Implements FLG-04.
Why: one evaluation point, nothing exposed to the client.
Check: ESLint (flag SDK imports banned); Reviewer.
Source: 33

## UI

### FE-20 Styling
Tier: Default
The styling approach is a project answer (default: the framework's scoped styles + design tokens). Design tokens as CSS custom properties; no inline styles; component-scoped styles.
Why: consistent theming, no global leakage.
Check: ESLint; Reviewer.
Source: 23, 34

### FE-21 State
Tier: Default
Server data through the framework's data-fetching cache (e.g. TanStack Query); UI state in components; a global store only when two or more features share client state.
Why: server state and UI state have different lifecycles.
Check: Reviewer.
Source: 23

### FE-22 Accessibility
Tier: Default
WCAG 2.2 AA; semantic HTML; an automated check (e.g. axe via Playwright) on every page the e2e tests visit, failing on serious/critical.
Why: accessibility is checked, not promised.
Check: e2e step.
Source: 23

### FE-23 Translations via a CMS
Tier: Default
When translations are needed, a CMS is added (chosen per project; default none); no i18n library in the frontend.
Why: content stays with content owners.
Check: ESLint (i18n library imports banned); Reviewer.
Source: 23, 34

## Local development

### FE-30 Two ways to run, same code
Tier: Default
The Aspire AppHost starts everything. Standalone: a `compose.yaml` (Docker/Podman) runs the BFF, APIs and dependencies from images; the frontend dev server proxies to the BFF via one setting (e.g. `BFF_URL`). Sign-in in both modes goes through the BFF against the project's dev identity provider; no fake auth in the frontend.
Why: frontend developers don't need the .NET toolchain; auth is never faked.
Check: Reviewer.
Source: 23

## Tests and gates

### FE-40 Double loop with Playwright
Tier: Default
Playwright e2e tests with the Page Object Model are the acceptance layer (BDD-reading names); component/unit tests with the framework's standard runner (e.g. Vitest). e2e runs locally and in the build pipeline against the whole system started the same way (e.g. Aspire + Testcontainers), before the image is pushed.
Implements TST-01.
Why: the outer loop proves the user's flow end to end.
Check: TDD gate; CI.
Source: 23

### FE-41 Page objects
Tier: Default
One page object per page or screen; locators by role or label, `data-testid` only when nothing else fits, no CSS or XPath; assertions live in tests; no shared state.
Why: tests read like a user and survive markup changes.
Check: ESLint (Playwright plugin); Reviewer.
Source: 23

### FE-42 Build pipeline
Tier: Default
Lint + format check, type check, unit tests, mutation testing (StrykerJS, TST-11), dependency audit (e.g. `npm audit`) failing on high/critical; ESLint with the framework plugin (e.g. `eslint-plugin-svelte`), disable comments with reasons after `--`, unused disables as errors; dependency-cruiser for feature boundaries.
Why: implements STR-15, STR-16, SEC-11 for the frontend.
Check: committed `eslint.config.js`, `.dependency-cruiser.cjs`; CI.
Source: 23, 26
