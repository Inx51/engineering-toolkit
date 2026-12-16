# Advisor `toolkit:advisor`

Picks the system shape (small workload, single-project service, modular monolith, microservices only by extraction) and where a new business capability goes, states it with the signal that decided it, and waits for a yes. It writes no code.

## How it starts

Automatically, by its description: starting a new system or service, adding a business capability, or asking how to structure something. `/toolkit:init` offers it on an empty repo.

## What it reads

- `core/modules.md`, `core/general.md`, `project.md` and the stack's `general.md` from the Profile cache
- the workspace facts (`workspace.md`, `systems/*.md`) when the session has them
- the existing code's solution or module layout

## What it does and writes

- States the shape in one line with the signal (the number of capabilities with their own data, MOD-02) and waits (MOD-03); existing code keeps its shape (MOD-04).
- After a yes: records the shape in the project Profile (`init.mjs write`, shown first) and hands over to the stack's Scaffolder.
- A shape against the MOD-02 signal, or an extraction, goes to `toolkit:adr` first, with an `Overrides MOD-02 … (ADR-NNNN)` line.

## Example

"Start a new webshop with catalog, ordering and payment" → "Modular monolith: three capabilities with their own data. Shall I go ahead?"

## See also

- [`SKILL.md`](SKILL.md)
- [Modules skill](../modules/README.md)
- [ADR skill](../adr/README.md)
- the stack Scaffolders, e.g. [.NET Scaffolder](../../../toolkit-dotnet/skills/scaffold/README.md)
