# Knowledge skill `toolkit:modules`

Module boundaries and system shape: what a Module is, what may cross a boundary (only Contracts), public APIs for reads, events and commands between Modules, and when something may become a microservice (only by extraction).

A knowledge skill holds no principles itself: it tells the agent which Profile cache files to read before acting, plus the how-to that is not a principle. Explanations cite principle IDs; when two instructions conflict, the user is asked.

## How it starts

Automatically, by its description (`SKILL.md`), or with `/toolkit:modules`. The skill-hints hook also names it when a prompt contains one of its keywords (`hooks/hints.json`).

## What it reads

- From the repo's Profile cache (`.toolkit/cache/profile/`): `core/modules.md`, `core/messaging.md`, `core/general.md`
- `project.md` (this repo's and its system's answers)
- the stack's matching file, e.g. `dotnet/solution.md`

## What it does and writes

- Nothing. It guides the agent's work; the work itself goes through the other skills and the process hooks.
- No Profile cache in the repo: it tells the user that starting a new session builds it, and stops.

## Example

"Payments needs the order total" → reads `core/modules.md` and `core/messaging.md`, proposes a read on the Orders public API (MSG-01) rather than a reference to Orders' internals (MOD-08).

## See also

- [`SKILL.md`](SKILL.md): the instructions the agent follows
- [Default Profiles](../../profiles/default/README.md): where the principles live
- [toolkit plugin](../../README.md)
