---
name: scaffold
description: "Creates .NET building blocks: a new system (single-project service or modular monolith), a Module, a Feature Slice, a Consumer, Contracts, test projects, architecture tests, ServiceDefaults, and the build config (Directory.Build.props, .editorconfig, BannedSymbols.txt, Opengrep rules). Use when asked to create, add or set up a new .NET service, Module, slice, endpoint project, consumer or test project, or to add the toolkit's .NET config to a repo."
---

# .NET Scaffolder

## 1. Read first

From the Profile cache of the repo you scaffold in (`.toolkit/cache/profile/` at its root):

- `dotnet/general.md`, `dotnet/solution.md`, `dotnet/testing.md`, and `dotnet/messaging.md` for a Consumer or `dotnet/web.md` for an endpoint or Host
- `core/modules.md`, `core/testing.md`
- `project.md` (earlier answers, such as the solution prefix)

No cache, or no `dotnet/` folder in it: tell the user that a new session with `toolkit-dotnet` enabled builds it, and stop. Each file holds every listed Profile's part; the later part wins, so a project Profile may change or retire what the recipes below assume. Follow the Profile, not the recipe, where they differ.

## 2. Work out what to create

| Asked for | Recipe |
|---|---|
| a new system or service | [references/system.md](references/system.md) |
| a Module | [references/module.md](references/module.md) |
| a Feature Slice or endpoint | [references/slice.md](references/slice.md) |
| a Consumer of an event or command | [references/consumer.md](references/consumer.md) |
| test projects, architecture tests | [references/tests.md](references/tests.md) |
| the build config only (also `/toolkit:init`) | [references/config.md](references/config.md) |

- **An existing solution keeps its shape and names** (MOD-04): read the `.sln`/`.slnx` and the project names first; derive the prefix from them.
- **A new system**: the shape comes from the number of business capabilities with their own data (MOD-02). If the user or the Advisor hasn't settled it, state the shape and that signal in one line and wait (MOD-03).
- **Missing answers** (prefix, database provider, Module name): ask once, all together. Record each new answer in the project Profile (section 5).

## 3. Show the plan, wait for a yes

List every project, folder and file you will create, the config you will copy, and the first failing test. Nothing is written until the user says yes.

A plan holding an ADR-worthy choice (DEC-01) hands that choice to `toolkit:adr` first: a package, image, external service or approach the user asked for beyond the recipe, or a shape against the MOD-02 signal. What the recipe itself adds, and catalogue `default`s, never need one.

## 4. Build it test-first

- Project files, solution entries and config first: the TDD gate never blocks `*.csproj`, `*.props`, `*.sln*` and test projects.
- Then the acceptance test for the first behaviour (Given/When/Then, through HTTP for an endpoint), run `dotnet test`, show it red (a compile error counts), and only then write the production code it demands (TST-01, TST-03). The acceptance test is never changed to make code pass (TST-02).
- One behaviour at a time; refactor only after green (`echo tdd:refactor`).
- Architecture tests come with every new Module ([references/tests.md](references/tests.md)).
- Finish with `dotnet build` and `dotnet test` green. Warnings fail the build: fix them, never suppress them without a reason.

## 5. Record new answers

Answers the Profile didn't hold go into the project Profile, so nobody is asked twice: add a line under `## Answers` in `.toolkit/profile/PROFILE.md` (e.g. `- .NET solution prefix: Acme (scaffold, 2026-12-12)`). No project Profile yet: create `.toolkit/profile/profile.json` (`{ "name": "<repo>", "prefix": "<SHORT>" }`) and `PROFILE.md`, and add `{ "path": ".toolkit/profile" }` after `"default"` in `.toolkit/profiles.json` (create it as `{ "profiles": ["default", { "path": ".toolkit/profile" }] }`). Tell the user a new session loads it.

## Explaining a choice

Cite the principle ID (e.g. `NET-01`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask before acting.
