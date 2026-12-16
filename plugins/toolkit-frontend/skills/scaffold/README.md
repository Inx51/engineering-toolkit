# Scaffolder `toolkit-frontend:scaffold`

Creates frontend building blocks: a Host (SPA + BFF, or SSR as its own BFF), feature folders, a generated API client, page objects and tests, and the config (`eslint.config.js`, `.dependency-cruiser.cjs`, `tsconfig.json`, `vitest.config.ts`, `stryker.config.json`).

## How it starts

Automatically, by its description, `/toolkit-frontend:scaffold`, the Advisor's hand-over, or `/toolkit:init` (config only).

## What it reads

- `frontend.md`, `core/modules.md`, `core/testing.md`, `core/api.md`, `core/security.md`, `project.md`
- the existing `package.json`, lockfile, `src/` and `e2e/`

## What it does and writes

- Shows the plan (with every package and version) and waits for a yes; ADR-worthy choices go to `toolkit:adr` first. Never picks a framework silently (FE-01).
- Merges scripts and pinned devDependencies into `package.json`, never overwrites a file; then test-first: a Playwright test through a page object, then Vitest units.

## Example

"Add a page where customers can cancel an open order" → plans `src/features/orders/cancel-order/`, the e2e test and page object first.

## See also

- [`SKILL.md`](SKILL.md), recipes in [`references/`](references/)
- [`frontend` Profile](../../../toolkit/profiles/default/frontend/README.md)
- [toolkit-frontend plugin](../../README.md)
