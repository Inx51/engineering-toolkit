# Knowledge skill `toolkit-frontend:frontend`

Frontend conventions for browser apps, framework-neutral: the framework comes from the project (React, Vue, Angular, Svelte, Blazor …), TypeScript strict, features by folder, a BFF for tokens, Playwright through page objects, Vitest and StrykerJS.

## How it starts

Automatically, by its description (UI, pages, components, frontend tests or config, or a framework name), or `/toolkit-frontend:frontend`. The skill-hints hook names it for words like `page`, `component`, `Svelte`, `Playwright`, `BFF`.

## What it reads

- `frontend.md` from the Profile cache (no areas)
- the `core/` files it cites, `project.md`

## What it does and writes

- Nothing. It tells the agent what to read and the how-to (run tests, lint, type check and dependency-cruiser with the lockfile's package manager; regenerate the API client); explanations cite FE IDs.
- No Profile cache in the repo: tells the user a new session builds it.

## Example

"Add a Svelte component that shows the order's status as a badge" → reads `frontend.md`.

## See also

- [`SKILL.md`](SKILL.md)
- [`frontend` Profile](../../../toolkit/profiles/default/frontend/README.md)
- [toolkit-frontend plugin](../../README.md)
