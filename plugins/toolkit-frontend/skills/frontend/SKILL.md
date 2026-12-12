---
name: frontend
description: "Frontend conventions for browser UIs in any framework (React, Vue, Svelte, Angular, Blazor, Razor): BFF and one origin, feature folders, generated API client, ProblemDetails and HAL-driven actions, styling, state, accessibility, Playwright page objects, Vitest, StrykerJS, ESLint and dependency-cruiser. Use when building or changing UI, pages, components or frontend tests, frontend config (package.json, tsconfig.json, eslint.config.js, playwright.config.*), or when a request names a frontend framework. Not for language-neutral design questions (what a Module is, whether to split one)."
---

# Frontend

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `frontend.md`: every FE principle, whatever the task touches (the frontend Profile has no area files).
- The `core/` file each FE principle cites (`Implements:` or `Overrides:`), when the task needs the reason behind it: `core/api.md` for the API client and links, `core/security.md` for the BFF and tokens, `core/testing.md` for the test loops, `core/flags.md` for flags.
- `project.md` (this repo's and its system's answers: the framework, styling approach, CMS, package manager).

`frontend.md` holds every listed Profile's part, in reading order; on the same topic the later part wins, so a project Profile can retire or change an FE principle. A .NET frontend (Blazor, Razor) follows FE principles for the UI and the `dotnet/` files for its C#. No cache folder, or no `frontend.md` in it, means the loader has not run with `toolkit-frontend` enabled in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **The framework is the project's**: take it from `project.md` or the code (`package.json`, `svelte.config.*`, `*.razor`). Never assume one or add a second; when neither says, ask.
- **Run things** from the frontend's folder (the one holding `package.json`) with the package manager its lockfile shows: unit tests with the framework's runner (e.g. `npx vitest run`), e2e with `npx playwright test`, `npx eslint .`, `npx tsc --noEmit` (or the framework's check, e.g. `svelte-check`), `npx depcruise src`, and StrykerJS as `mutation_gate.commands` in `.toolkit/cache/settings.json` names it, scoped to the changed files with `--mutate <files>` (StrykerJS has no `--since`; unscoped, it mutates every file).
- **A new frontend Host, feature folder or page object** is the `toolkit-frontend:scaffold` skill's job; use it rather than creating the files by hand.
- **Look before adding**: match the repo's existing `features/` layout, API client, page objects and `common/` before writing a new one. Regenerate the API client from the committed OpenAPI documents; never edit generated files.
- **ESLint, dependency-cruiser, TypeScript or Opengrep findings** name a rule; the principle it enforces is in the Profile's `Check:` lines. Fix the code, don't silence the rule; a disable comment needs its reason after `--`.

## Explaining a choice

Cite the principle ID (e.g. `FE-10`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
