---
name: dotnet
description: ".NET conventions: solution and project layout, Module projects, EF Core, Aspire, the MessageBus, endpoints, xUnit v3/Shouldly/NSubstitute, analyzers and build settings. Use when writing or changing C# or .NET project files (.cs, .csproj, .sln/.slnx, Directory.Build.props), or when a request names .NET, C#, EF Core or Aspire. Not for language-neutral design questions (what a Module is, whether to split one)."
---

# .NET

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `dotnet/general.md`, plus the area files the task touches:

| Task touches | Read |
|---|---|
| projects, folders, registration, Contracts, endpoints, Specifications, options, Hosts, Aspire, DbContexts | `dotnet/solution.md` |
| any C#: types, construction, static, errors, async, naming, logging, build settings, analyzers | `dotnet/code.md` |
| events, commands, consumers, the outbox | `dotnet/messaging.md` |
| HTTP, OpenAPI, JSON, HAL links, auth wiring, hardening, telemetry, feature flags, images | `dotnet/web.md` |
| tests, test projects, architecture tests, Stryker.NET | `dotnet/testing.md` |

- The `core/` file each NET principle cites (`Implements:`), when the task needs the reason behind it.
- `project.md` (this repo's and its system's answers).

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins, so a project Profile can retire or change a NET principle. No cache folder, or no `dotnet/` folder in it, means the loader has not run with `toolkit-dotnet` enabled in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **Run things** from the solution root: `dotnet build`, `dotnet test`, and Stryker.NET as `mutation_gate.commands` in `.toolkit/cache/settings.json` names it. Warnings fail the build; fix them, don't suppress them (a suppression needs a reason).
- **A new Module, Feature Slice, Consumer or Contracts project** is the `toolkit-dotnet:scaffold` skill's job; use it rather than creating the projects by hand.
- **Look before adding**: match the solution's existing layout, registration entry points and Framework Libraries before writing a new one.
- **Analyzer or Opengrep findings** name a rule; the principle it enforces is in the Profile's `Check:` lines. Fix the code, don't silence the rule.

## Explaining a choice

Cite the principle ID (e.g. `NET-21`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
