# A frontend Host

A frontend is a deployable like any Host (FE-02). Settle the framework first (FE-01); then the serving model follows from it (FE-10).

## Where it lives (FE-02)

- A JS/TS frontend: `src/Modules/Frontend/` (its own `package.json`, lockfile, `Dockerfile`).
- A .NET frontend (Blazor, Razor): `src/Modules/{ProjectName}/`, built with the `toolkit-dotnet` conventions.
- Micro frontends only when the user says so: each belongs to the Module it serves, or is its own Module, by cohesion.
- Its Kubernetes Host folder is created like any Host's (the `toolkit-infra` Scaffolder, when enabled).

## Serving: one origin, a BFF (FE-10)

| Framework | BFF |
|---|---|
| SPA (React, Vue, Angular, Svelte with Vite) | a small BFF Host, e.g. .NET + YARP in `src/Hosts/Bff/`: serves the static build, holds the session, proxies `/api/*` with the token attached. Scaffold it with `toolkit-dotnet:scaffold` |
| SSR (SvelteKit, Next, Nuxt) | the framework's server is the BFF: server-side hooks/route handlers hold the session and call the APIs |
| Blazor / Razor | the .NET Host is the BFF |

- The session lives in an encrypted, chunked, `HttpOnly`, `Secure`, `SameSite` cookie; a server-side store only when the user asks. Sign-in goes through the BFF against the project's IdP (SEC-01). Never tokens in `localStorage`, `sessionStorage` or JS memory: ESLint bans browser storage (FE-10).
- One origin: no CORS configuration anywhere.
- Flags are evaluated in the BFF and passed to the page (FE-14); no flag SDK in the browser (ESLint bans the common ones).
- Security headers (CSP, HSTS, frame-ancestors) are set by the BFF (SEC-09).

## Files

```
src/Modules/Frontend/
  package.json            # framework packages + the template's scripts and devDependencies (config.md)
  tsconfig.json  eslint.config.js  .dependency-cruiser.cjs  vitest.config.ts  stryker.config.json
  playwright.config.ts    # baseURL from BFF_URL (FE-30); webServer only for the standalone mode
  Dockerfile              # multi-stage: build with the lockfile's package manager, serve from the BFF image or the SSR server (DLV-06)
  src/
    common/api/           # generated client + the one error handler (api-client.md)
    features/{module}/{slice}/
  e2e/
    pages/                # page objects (page-object.md)
    {feature}.spec.ts
```

## Local development (FE-30)

- The Aspire AppHost starts the frontend with everything else (add it as an npm/Vite app resource and reference the BFF).
- Standalone: a `compose.yaml` runs the BFF, the APIs and their dependencies from images; the dev server proxies to the BFF via one setting, `BFF_URL`. Sign-in in both modes goes through the BFF against the dev IdP; never fake auth in the frontend.

## Order of work

1. `package.json` (framework + template devDependencies), config files, `playwright.config.ts`: no test needed. Install with the lockfile's package manager.
2. The first e2e test through a page object: the page the user asked for, signed in through the BFF. Red.
3. The BFF (or the SSR server's session handling) and the page, until it is green. Then the inner loop per unit.
4. `Dockerfile` and the compose/AppHost entries; the pipeline steps are `toolkit:delivery`'s (FE-42).
