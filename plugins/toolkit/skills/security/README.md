# Knowledge skill `toolkit:security`

Security and observability: authentication with any OIDC provider, deny by default, permissions instead of roles, per-resource checks, zero secrets, hardening; structured logs, traces, metrics and health checks.

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:security`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/security.md`, `core/observability.md`, `core/general.md`
- `project.md`
- the stack's web file, e.g. `dotnet/web.md`

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"Only the order's owner may cancel it" → a per-resource check in the handler that answers 404 to others (SEC-05), plus 401 and 403 tests (SEC-12).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
