# Profile `dotnet`

How the `core` principles are carried out in .NET 10 (C#) with EF Core, .NET Aspire, xUnit v3, Testcontainers and the hand-rolled Framework Libraries (`MessageBus`, `Results`, `Guards`, `Specifications`, `Hal`). Read after `core`. It is read while the `toolkit-dotnet` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`solution.md`](solution.md) | `NET 01–19` | Projects, folders, registration, contracts, endpoints |
| [`code.md`](code.md) | `NET 20–49` | Types, construction, static, errors, async, logging, build |
| [`messaging.md`](messaging.md) | `NET 50–59` | MessageBus API |
| [`web.md`](web.md) | `NET 60–79` | HTTP, OpenAPI, security, observability, flags |
| [`testing.md`](testing.md) | `NET 80–99` | Test projects, tools, mutation |

[`PROFILE.md`](PROFILE.md) opens the Profile.

## Settings

[`settings.json`](settings.json): The .NET test command (`dotnet test`), production and never-blocked globs, the acceptance-test globs, the Stryker.NET mutation command, the Opengrep rule folder, and the `nuget` manifests for the ADR prompt.

## Used by

[`toolkit-dotnet:dotnet`](../../../../toolkit-dotnet/skills/dotnet/README.md) and the [.NET Scaffolder](../../../../toolkit-dotnet/skills/scaffold/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
