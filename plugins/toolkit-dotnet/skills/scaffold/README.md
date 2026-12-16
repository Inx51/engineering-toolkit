# Scaffolder `toolkit-dotnet:scaffold`

Creates .NET building blocks from recipes (`references/`) and templates (`templates/`): a new system (single-project service or modular monolith), a Module, a Feature Slice, a Consumer, Contracts, test projects, architecture tests, ServiceDefaults, and the build config (`Directory.Build.props`, `Directory.Packages.props`, `.editorconfig`, `BannedSymbols.txt`, Opengrep rules).

## How it starts

Automatically, by its description (create, add or set up a .NET service, Module, slice, endpoint project, consumer or test project, or the config), `/toolkit-dotnet:scaffold`, the Advisor's hand-over, or `/toolkit:init` (config only).

## What it reads

- `dotnet/solution.md`, `testing.md`, `messaging.md` or `web.md`, `core/modules.md`, `core/testing.md`, `project.md` from the Profile cache
- the existing solution's names and shape

## What it does and writes

- Shows the plan (every project, folder, file and the first failing test) and waits for a yes; a plan holding an ADR-worthy choice goes to `toolkit:adr` first.
- Copies config without overwriting existing files, then builds the code test-first through the TDD gate.
- Records new answers (e.g. the solution prefix) under `## Answers` in `.toolkit/profile/PROFILE.md`.

## Example

"Add a Payments module" → plans `Acme.Module.Payments`, `.Contracts` and `.Tests` with architecture tests, waits, then starts with a red test.

## See also

- [`SKILL.md`](SKILL.md), recipes in [`references/`](references/)
- [`dotnet` Profile](../../../toolkit/profiles/default/dotnet/README.md)
- [toolkit-dotnet plugin](../../README.md)
