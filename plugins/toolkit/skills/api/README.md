# Knowledge skill `toolkit:api`

HTTP API design: routes, status codes and ProblemDetails, versioning, the committed OpenAPI document, HAL links, pagination, long-running work; and feature flags for new behaviour and breaking changes.

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:api`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/api.md`, `core/flags.md`, `core/general.md`
- `project.md`
- the stack's web file, e.g. `dotnet/web.md`

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"Add an endpoint to cancel an order" → reads `core/api.md` and `core/flags.md`, asks REST or RPC style (API-01) and puts the endpoint behind a flag (FLG-01).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
