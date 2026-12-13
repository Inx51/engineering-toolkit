---
name: extract-module
description: Extracts a Module into its own deployable service. Use with /toolkit-dotnet:extract-module {Module}.
disable-model-invocation: true
argument-hint: "{Module}"
---

# Extract a Module

Turns one Module of a modular monolith into its own deployable service, in the same repo, without changing the Module's code. It runs only on the user's instruction (MOD-05): this command is that instruction for the Module named; never extend it to other Modules unasked.

## 1. Read first

From the Profile cache of the repo (`.toolkit/cache/profile/` at its root):

- `core/modules.md` (MOD-05, MOD-11, MOD-14), `core/messaging.md` (MSG-02, MSG-04, MSG-15), `core/api.md` (API-11), `core/security.md` (SEC-03, SEC-12)
- `dotnet/solution.md` (NET-06, NET-07, NET-11), `dotnet/messaging.md`, `dotnet/web.md`, `dotnet/testing.md`
- `project.md` (the broker transport, environments, registry, cluster)

No cache, or no `dotnet/` folder in it: tell the user that a new session with `toolkit-dotnet` enabled builds it, and stop. No Module named, or several: ask which one; extract one per run unless the user named all of them.

## 2. Find out what the Module touches

From the solution (`.sln`/`.slnx`) and the code, find:

- the Module's projects (`{Prefix}.Module.{Module}`, `.Contracts`, tests) and the Host(s) that compose it (`Add{Module}`, `Use{Module}`);
- its public API `I{Module}Service` and its methods; its events and commands in `.Contracts`;
- every **caller**: Modules that use `I{Module}Service`, consume its events or send it commands;
- its data: its own `DbContext`, schema and migrations (MOD-11).

If it is not extractable as it stands (another Module reads its tables or its internals, MOD-14), stop and show where: that is a fix before extraction, not part of it.

## 3. Show the checklist, wait for a yes

Present the checklist filled in with the real names, and wait. Nothing is written before a yes; the user may drop or change items.

1. **New Host** `src/Hosts/{Prefix}.{Module}/` composing only this Module (`Add{Module}`, `Use{Module}`), with `ServiceDefaults`, `ValidateOnBuild` and `ValidateScopes` (NET-11); added to the Aspire AppHost.
2. **Own database** for the Module's `DbContext`; migrations applied at startup (DLV-14). The old Host stops registering the Module.
3. **Broker transport** for its events and commands: separate databases need one (MSG-15). Take it from `project.md`; if it says `InProcess`, ask which broker. Say plainly if the chosen transport isn't available in the MessageBus yet; the user decides whether to wait.
4. **Remote endpoints** under `/internal/v{n}/` mapping each `I{Module}Service` method (API-11): plain JSON, outside the public OpenAPI document and ingress, authenticated (SEC-03).
5. **A remote client in each caller**: `Clients/{Module}/{Module}HttpClient.cs` implementing `I{Module}Service`, deserialising into the caller's own records (NET-07, MSG-04), registered by the caller's Host instead of the Module, with timeouts and retries from `ServiceDefaults` (MSG-02).
6. **Deployment**: the Host's image (`Dockerfile`), its Kubernetes Host folder and infrastructure through `toolkit-infra:scaffold`, and the build pipeline through `/toolkit:init` (re-run, it shows the diff).
7. **Tests**: acceptance tests for each internal endpoint, 401 without a token and 403 without the permission (SEC-12); each caller's acceptance tests run through its remote client against the new Host; architecture tests updated for the new Host.

The Module's own code doesn't change. The service stays in this repo; a repo of its own only if the user asks (MOD-05).

## 4. Carry it out test-first

Item by item, in the order above: the acceptance test first, run red (`dotnet test`; a compile error counts), then only the code it demands (TST-01, TST-03), through the TDD gate. Use `toolkit-dotnet:scaffold` for the new Host's projects and config. After each item: tests green, mutation run on what changed, then ask before committing it as its own commit.

## Explaining a choice

Cite the principle ID (e.g. `MOD-05`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
