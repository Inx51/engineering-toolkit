# toolkit-frontend

Frontend stack: frontend conventions, scaffolder and config templates.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Knowledge skill `frontend` (`skills/frontend/SKILL.md`) | Skill | Automatically, by its description (UI, pages, components, frontend tests or config, or a request naming a frontend framework); or `/toolkit-frontend:frontend`. The `toolkit` hint hook also names it while this plugin is enabled (e.g. `page`, `component`, `Svelte`, `React`, `Vue`, `Playwright`, `BFF`) | The request; the repo's Profile cache: `frontend.md` (the frontend Profile has no areas), the `core/` files it cites, `project.md` | Nothing. Tells the agent what to read before acting and the how-to that is not a principle (the framework comes from the project, run tests/lint/type check/dependency-cruiser with the lockfile's package manager, regenerate the API client); explanations cite FE IDs; conflicts are asked. No `frontend.md` cache: tells the user a new session builds it | "Add a Svelte component that shows the order's status as a badge" → loads, reads `frontend.md` |

Evals: `scripts/eval-stack.sh toolkit-frontend --ablation none --runs 1 --scaffold --trust-plugin --no-publish` (from the repo root).
