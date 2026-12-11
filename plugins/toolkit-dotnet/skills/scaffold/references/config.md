# The .NET build config

Committed config is the enforcement (TLS-05). The templates are in `${CLAUDE_SKILL_DIR}/templates/`.

## What goes where

| Template | Goes to | Enforces |
|---|---|---|
| `solution/Directory.Build.props` | solution root | NET-45: nullable, warnings as errors, `latest-recommended`, code style in build, NuGet audit (high and critical fail) |
| `solution/Directory.Packages.props` | solution root | Central Package Management; BannedApiAnalyzers and VS Threading analyzers for every project |
| `solution/.editorconfig` | solution root | CA1502, CA1852, CA1822, CA2016, CA1848, CA2254, RS0030 as errors; IDE0290 off; CA1716 off (NET-01's `.Module.` namespaces); CA1707 off in `*.Tests` (NET-82's `Given_…` names); naming (NET-40) |
| `solution/global.json` | solution root | opts `dotnet test` in to Microsoft.Testing.Platform for xUnit v3; add the `sdk` pin for a new system ([system.md](system.md)) |
| `solution/CodeMetricsConfig.txt` | solution root | CA1502 threshold 3 (STR-01, NET-46) |
| `solution/BannedSymbols.txt` | solution root | NET-32 and the banned-dependency principles, for every project |
| `solution/src/Modules/Directory.Build.props` + `BannedSymbols.Modules.txt` | `src/Modules/` | bans only for Modules: `IHttpContextAccessor`, `IConfiguration[...]`, `IsInRole` |
| `opengrep/dotnet/*.yaml` | `.toolkit/opengrep/dotnet/` | the Opengrep rules the `toolkit` hook runs after every write (NET-21, NET-22, NET-23, NET-31, STR-15, PAT-15) |

Also make sure `.toolkit/.gitignore` exists and contains `cache/`.

## Rules

- **Never overwrite a file that exists.** Compare it with the template and show the user the settings it lacks; add them only after a yes. An existing repo may defer a rule instead (TLS-08): that answer goes into the project Profile with its reason.
- A single-project service has no `src/Modules/`: put `BannedSymbols.Modules.txt` lines that apply to its feature code in its own project's `AdditionalFiles` only if the user wants them.
- Package versions in `Directory.Packages.props` are the ones the templates were tested with; Renovate keeps them current afterwards (DLV-13).
- After copying, run `dotnet build`. An existing codebase may now fail on many rules: list the counts per rule and ask whether to fix, or defer per rule (TLS-08). Don't fix a whole codebase unasked.
- A project Profile that retires a principle also removes what enforces it: the matching `BannedSymbols` line, `.editorconfig` severity or Opengrep rule file, with the reason as a comment where the format allows one.
