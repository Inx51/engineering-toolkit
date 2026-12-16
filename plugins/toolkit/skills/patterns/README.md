# Knowledge skill `toolkit:patterns`

Code-level design: repositories and specifications, error results vs exceptions, options and configuration, hand-written mapping, dependencies, method and class size, complexity and construction.

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:patterns`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/patterns.md`, `core/structure.md`, `core/general.md`
- `project.md`
- the stack's code file, e.g. `dotnet/code.md`

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"This handler is getting long" → reads `core/structure.md`, splits it under the 25-line and complexity-3 limits (STR-01, STR-03) with guard clauses first (STR-10).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
