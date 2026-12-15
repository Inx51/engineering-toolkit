---
name: scaffold
description: "Creates frontend building blocks in the project's framework: a new frontend Host (SPA with a BFF, or an SSR app as its own BFF), a feature folder or slice, the generated API client, a Playwright page object with its e2e test, unit tests, and the config (eslint.config.js, tsconfig.json, .dependency-cruiser.cjs, vitest.config.ts, stryker.config.json). Use when asked to create, add or set up a new frontend, web app, page, screen, feature, page object or frontend test, or to add the toolkit's frontend config to a repo."
---

# Frontend Scaffolder

## 1. Read first

From the Profile cache of the repo you scaffold in (`.toolkit/cache/profile/` at its root):

- `frontend.md` (every FE principle)
- `core/modules.md`, `core/testing.md`, `core/api.md` (the API client, links), `core/security.md` for a Host or BFF
- `project.md` (earlier answers: framework, styling, package manager, IdP, CMS)

No cache, or no `frontend.md` in it: tell the user that a new session with `toolkit-frontend` enabled builds it, and stop. Each file holds every listed Profile's part; the later part wins, so a project Profile may change or retire what the recipes below assume. Follow the Profile, not the recipe, where they differ.

## 2. Work out what to create

| Asked for | Recipe |
|---|---|
| a new frontend, web app or BFF | [references/host.md](references/host.md) |
| a feature, page or screen | [references/feature.md](references/feature.md) |
| the API client, or calling a new endpoint | [references/api-client.md](references/api-client.md) |
| a page object, e2e test | [references/page-object.md](references/page-object.md) |
| unit or component tests, test helpers | [references/tests.md](references/tests.md) |
| the config only (also `/toolkit:init`) | [references/config.md](references/config.md) |

- **The framework is the project's** (FE-01): take it from `project.md` or the code (`package.json`, `svelte.config.*`, `*.razor`). Neither says: ask, and never pick one silently. A framework with an opinionated structure (e.g. SvelteKit's `src/routes`, Next's `app/`) keeps it; features go beside it (FE-03).
- **An existing frontend keeps its layout and names** (MOD-04): read `package.json`, the lockfile, `src/` and `e2e/` first and match them. Use the package manager the lockfile shows.
- **Missing answers** (framework, styling, the IdP for local sign-in, which Module a feature belongs to): ask once, all together. Record each new answer in the project Profile (section 5).

## 3. Show the plan, wait for a yes

List every folder, file and config you will create or copy, every package you will add (with its version), and the first failing test. Nothing is written or installed until the user says yes.

A plan holding an ADR-worthy choice (DEC-01) hands that choice to `toolkit:adr` first: a package, image, external service or approach the user asked for beyond the recipe, or a shape against the MOD-02 signal. What the recipe itself adds, and catalogue `default`s, never need one.

## 4. Build it test-first

- `package.json`, config and test files first: the TDD gate never blocks tests, `e2e/`, `package.json` or lockfiles.
- Then the acceptance test for the first behaviour: a Playwright e2e test through a page object ([references/page-object.md](references/page-object.md)), run with `npx playwright test`, shown red, and only then the production code it demands (TST-01, TST-03, FE-40). The acceptance lock guards `e2e/`: once red, it is not edited to make code pass (TST-02).
- Inner loop: a Vitest test next to the code for each unit behaviour, red before green, one at a time; refactor only after green (`echo tdd:refactor`).
- Mutation testing inside every cycle (TST-11): run the `mutation_gate.commands` entry from `.toolkit/cache/settings.json` scoped to the changed files, e.g. `npx stryker run --incremental --mutate src/features/orders/view-order/status-badge.ts`. StrykerJS has no `--since`; unscoped, it mutates every file. A surviving mutant gets a test, not a lower threshold.
- Finish with the unit tests, `npx playwright test`, `npx eslint .`, the type check and `npx depcruise src e2e` clean. Fix findings; a disable comment needs its reason after `--`.

## 5. Record new answers

Answers the Profile didn't hold go into the project Profile, so nobody is asked twice: add a line under `## Answers` in `.toolkit/profile/PROFILE.md` (e.g. `- Frontend framework: SvelteKit (scaffold, 2026-12-12)`). No project Profile yet: create `.toolkit/profile/profile.json` (`{ "name": "<repo>", "prefix": "<SHORT>" }`) and `PROFILE.md`, and add `{ "path": ".toolkit/profile" }` after `"default"` in `.toolkit/profiles.json` (create it as `{ "profiles": ["default", { "path": ".toolkit/profile" }] }`). Tell the user a new session loads it.

## Explaining a choice

Cite the principle ID (e.g. `FE-10`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask before acting.
