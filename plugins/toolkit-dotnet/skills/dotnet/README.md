# Knowledge skill `toolkit-dotnet:dotnet`

.NET conventions: solution and project layout, Module projects, EF Core, Aspire, the MessageBus, endpoints, xUnit v3 / Shouldly / NSubstitute, analyzers and build settings. Not for language-neutral design questions (those go to `toolkit:modules`).

## How it starts

Automatically, by its description (C# or .NET project files, or a request naming .NET, C#, EF Core or Aspire), or `/toolkit-dotnet:dotnet`. The skill-hints hook names it while the plugin is enabled.

## What it reads

- `dotnet/general.md` plus the area files the task touches (`solution`, `code`, `messaging`, `web`, `testing`) from the Profile cache
- the `core/` files they cite, `project.md`

## What it does and writes

- Nothing. It tells the agent what to read and the .NET how-to that is not a principle; explanations cite NET IDs.
- No Profile cache in the repo: tells the user a new session builds it.

## Example

"Add a consumer in the Mailer API" → reads `dotnet/messaging.md` and `dotnet/solution.md`.

## See also

- [`SKILL.md`](SKILL.md)
- [`dotnet` Profile](../../../toolkit/profiles/default/dotnet/README.md)
- [toolkit-dotnet plugin](../../README.md)
