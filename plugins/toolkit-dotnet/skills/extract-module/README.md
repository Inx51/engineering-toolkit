# Extract a Module `/toolkit-dotnet:extract-module`

Turns a Module of a modular monolith into its own service, only on the user's instruction (MOD-05): own Host, own database, a broker transport, internal endpoints and an HTTP client for its public API in each caller.

## How it starts

Slash only: `/toolkit-dotnet:extract-module {Module}`.

## What it reads

- `core/modules.md`, `core/messaging.md`, `core/api.md`, `core/security.md`, `dotnet/*.md`, `project.md` from the Profile cache
- the solution: the Module's projects, public API, events and commands, callers and `DbContext`

## What it does and writes

- Stops if the Module isn't extractable (MOD-14) and says why.
- Shows MOD-05's checklist filled in with the real names and waits; then works item by item, test-first, a commit per item after a yes.
- An extraction is ADR-worthy: the decision goes through `toolkit:adr`.

## Example

`/toolkit-dotnet:extract-module Orders` → the checklist for Orders (Payments gets `Clients/Orders/OrdersHttpClient.cs`), then waits.

## See also

- [`SKILL.md`](SKILL.md)
- [`dotnet` Profile](../../../toolkit/profiles/default/dotnet/README.md)
- [toolkit-dotnet plugin](../../README.md)
