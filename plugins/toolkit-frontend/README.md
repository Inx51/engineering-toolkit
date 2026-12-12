# toolkit-frontend

Frontend stack: frontend conventions, scaffolder and config templates.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Knowledge skill `frontend` (`skills/frontend/SKILL.md`) | Skill | Automatically, by its description (UI, pages, components, frontend tests or config, or a request naming a frontend framework); or `/toolkit-frontend:frontend`. The `toolkit` hint hook also names it while this plugin is enabled (e.g. `page`, `component`, `Svelte`, `React`, `Vue`, `Playwright`, `BFF`) | The request; the repo's Profile cache: `frontend.md` (the frontend Profile has no areas), the `core/` files it cites, `project.md` | Nothing. Tells the agent what to read before acting and the how-to that is not a principle (the framework comes from the project, run tests/lint/type check/dependency-cruiser with the lockfile's package manager, regenerate the API client); explanations cite FE IDs; conflicts are asked. No `frontend.md` cache: tells the user a new session builds it | "Add a Svelte component that shows the order's status as a badge" → loads, reads `frontend.md` |
| Scaffolder `scaffold` (`skills/scaffold/SKILL.md`, recipes in `references/`, config in `templates/`) | Skill | Automatically, by its description (create, add or set up a frontend, web app, page, screen, feature, page object or frontend test, or the frontend config); or `/toolkit-frontend:scaffold`; later the Advisor's hand-over and `/toolkit:init` (config only) | The request; the Profile cache (`frontend.md`, `core/modules.md`, `core/testing.md`, `core/api.md`, `core/security.md`, `project.md`); the existing `package.json`, lockfile, `src/` and `e2e/` | After the user says yes to the plan: folders and config from `templates/` (`eslint.config.js`, `.dependency-cruiser.cjs`, `tsconfig.json`, `vitest.config.ts`, `stryker.config.json`, the `package.json` scripts and pinned devDependencies merged in; never overwrites an existing file), then code test-first: a Playwright e2e test through a page object, then Vitest units, StrykerJS scoped with `--mutate`; new answers (e.g. the framework) under `## Answers` in `.toolkit/profile/PROFILE.md`. Never picks a framework silently (FE-01) | "Add a page where customers can cancel an open order" in a SvelteKit repo → plans `src/features/orders/cancel-order/`, a thin route, the e2e test and page object first, the cancel button from the order's `cancel` link; waits for a yes |

Evals: `scripts/eval-stack.sh toolkit-frontend --ablation none --runs 1 --scaffold --trust-plugin --no-publish` (from the repo root).
