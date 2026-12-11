# toolkit-dotnet

.NET stack: .NET conventions, scaffolder, module extraction and config templates.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Knowledge skill `dotnet` (`skills/dotnet/SKILL.md`) | Skill | Automatically, by its description (C#/.NET files, or a request naming .NET, C#, EF Core, Aspire); or `/toolkit-dotnet:dotnet`. The `toolkit` hint hook also names it while this plugin is enabled | The request; the repo's Profile cache: `dotnet/general.md` plus the area files the task touches (`solution`, `code`, `messaging`, `web`, `testing`), the `core/` files they cite, `project.md` | Nothing. Tells the agent what to read before acting and the how-to that is not a principle; explanations cite NET IDs; conflicts are asked. No `dotnet/` cache: tells the user a new session builds it | "Add a consumer in the Mailer API" → loads, reads `dotnet/messaging.md` and `dotnet/solution.md` |

Evals: `scripts/eval-stack.sh toolkit-dotnet --ablation none --runs 1 --scaffold --trust-plugin --no-publish` (from the repo root; the eval runner skips a plugin whose dependencies are missing, so the script evaluates a copy without them).
