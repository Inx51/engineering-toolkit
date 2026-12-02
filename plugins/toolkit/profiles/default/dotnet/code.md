# .NET code (`NET` 20–49)

## Types and members

### NET-20 internal sealed by default
Tier: Rule
Everything inside a Module is `internal sealed`; `public` only for `Add{Module}`/`Use{Module}` and `.Contracts`; `InternalsVisibleTo` the `.Tests` project; CA1852 on. A class tests substitute is left unsealed with `virtual` members instead.
Why: the public surface is exactly the contract (MOD-08).
Check: CA1852; ArchUnitNET; Reviewer.
Source: 14

### NET-21 Never primary constructors or positional records
Tier: Rule
No primary constructors and no positional records, in any code (Modules, Framework Libraries, tests), wherever C# allows a classic constructor. Injected dependencies are `private readonly _camelCase` fields assigned in a classic constructor, without null checks.
Why: one construction style, explicit fields, and constructor validation where needed (STR-08).
Check: Opengrep `dotnet/no-primary-constructors` (regex; multi-line declarations fall back to the Reviewer); `.editorconfig` switches IDE0290 off.
Source: 14 (amended by 25), 31

### NET-22 Records for data, classes for behaviour
Tier: Rule
`record` for data (models, requests/responses, events/commands, value objects), never positional: get-only properties assigned in a classic constructor. Built from a domain object → the constructor takes the domain object. Built from JSON → one constructor with a parameter per property (System.Text.Json binds by name); `[JsonConstructor]` when there is more than one. `class` for behaviour and identity.
Why: data and behaviour read differently; JSON binding stays explicit.
Check: Opengrep (positional records); Reviewer.
Source: 14

### NET-23 Domain objects are built by constructors
Tier: Rule
No static `Create` or other static factory methods on classes or records; objects (domain objects and value objects included) are built with constructors. Validation returning a `Result` runs in the caller with Guards before construction; the constructor only enforces its invariants by panicking (`Guard….ThrowIfFailure()`). Serializers and EF use a constructor or mapping too. Exception: a static `…Async` factory whose creation must await I/O.
Why: implements STR-08.
Check: Opengrep `dotnet/no-static-factories` (AST; `…Async` allowed).
Source: 14 (amended by 24, 29), 31

### NET-24 EF entities are plain persistence classes
Tier: Rule
EF Core DB Entities have `{ get; set; }` properties, normally no constructor, and are built by `ToEntity()` with an object initialiser.
Why: persistence shapes stay dumb; the domain is in domain objects (PAT-03).
Check: Reviewer.
Source: 14

### NET-25 Member order
Tier: Rule
Constants and static fields, instance fields, properties, constructor(s), public methods, private helpers by the stepdown rule.
Why: implements STR-12 (properties before the constructor, unlike StyleCop's order).
Check: Reviewer (judgment list).
Source: 14, 26

### NET-26 Substituting concrete types
Tier: Default
Where STR-09 says no interface, tests substitute a concrete class with NSubstitute on `virtual` members.
Why: implements STR-09.
Check: Reviewer.
Source: 14

### NET-27 Expression-bodied members
Tier: Preference
Expression-bodied members only for a single expression that fits on one line and keeps the intent clear.
Why: taste.
Check: Reviewer (note).
Source: 14

### NET-28 More than three parameters, one per line
Tier: Preference
More than 3 parameters or arguments (declarations and calls of methods, constructors, lambdas) → each on its own line, the first one too; indentation only, no line-length rule.
Why: long parameter lists read as lists.
Check: Reviewer (note).
Source: 14 (amended by 11)

## static and patterns to avoid

### NET-30 static only for the listed exceptions
Tier: Rule
`static` is allowed only for: extension methods, `const` fields, constants-only classes in `Constants/`, source-generated `[LoggerMessage]` methods, our own `Guard`, `private static` helpers that use no instance state (CA1822), and `…Async` factories (NET-23). No static fields with state, no other public static members.
Why: implements PAT-15; statics can't be substituted.
Check: Opengrep; CA1822; Reviewer.
Source: 09 (amended by 24)

### NET-31 No Try pattern
Tier: Default
Avoid `bool TryX(…, out T)` in our code (calling BCL `TryParse` is fine). A mapping of external input that may be incomplete maps what is there (e.g. a nullable property) and the core decides what an invalid message means. When a caller must learn that nothing could be produced and the reason doesn't matter, return a nullable with an `OrDefault` suffix (`ToXOrDefault()`).
Why: `out` parameters hide the reason for failure and fight the `Result` model.
Check: Opengrep `dotnet/no-try-out` (declarations only).
Source: 09 (amended by 24), 31

### NET-32 Banned runtime dependencies
Tier: Rule
No MediatR, MassTransit (new adoption), AutoMapper/Mapster or other mappers, third-party guard libraries, `Swashbuckle`, the EF InMemory provider, vendor telemetry SDKs, IdP SDKs.
Why: implements PAT-12, OBS-01, SEC-01.
Check: `BannedSymbols.txt` (BannedApiAnalyzers) + package review; Reviewer.
Source: 03, 05, 09, 18, 19, 20

## Errors

### NET-35 Result and Guards libraries
Tier: Default
New projects use the hand-rolled `Result`/`Result<T>` in `Results/Results` (on .NET 11+, C# unions for ok | error when the language has them): success and failure are built with constructors (`new Result()`, `new Result(error)`), several results combine with the `Combine()` extension on `IEnumerable<Result>`, `ThrowIfFailure()` turns a failure into an exception. Errors carry a kind (API-05). Guards in `Guards/Guards` (`Guard.NotNull`, `NotNullOrWhiteSpace`, `EmailAddress`, …) return `Result`, with the parameter name from `[CallerArgumentExpression]`. An existing project without result types follows its exceptions.
Why: implements PAT-07, PAT-08 within the no-static-factory Rule.
Check: Reviewer (ignored `Result` is on the judgment list; IDE0058 rejected as too noisy).
Source: 09, 18, 24, 30 Q6

### NET-36 Errors map centrally
Tier: Default
`ToProblem()` in `Results` maps error kinds to ProblemDetails; the `Results` library hides ASP.NET's `Results` class, so endpoints use `TypedResults`. Unhandled exceptions → 500 from a global exception handler.
Why: implements API-05.
Check: Reviewer.
Source: 18 (amended by 11)

## Async

### NET-38 Async rules
Tier: Rule
`Async` suffix; `CancellationToken ct` last and always passed on; no `.Result`, `.Wait()` or `async void`; `ConfigureAwait(false)` only in Framework Libraries; `ValueTask` only when measured.
Why: implements STR-11.
Check: VS Threading analyzers + CA2016; Reviewer.
Source: 14, 26

## Naming and comments

### NET-40 .NET naming
Tier: Default
.NET naming guidelines; abbreviations only `Id`, `Http`, `ct`; file-scoped namespaces; one type per file; `var` when the type is obvious. XML docs only on `.Contracts` and Framework Libraries.
Why: implements STR-13, STR-14.
Check: IDE rules via `.editorconfig` + `EnforceCodeStyleInBuild`.
Source: 14

## Logging

### NET-42 [LoggerMessage] only
Tier: Rule
Logging uses `[LoggerMessage]` source generation in `partial` classes; never interpolated `LogX` calls.
Why: implements OBS-03 with zero-allocation structured logs.
Check: CA1848/CA2254 as errors; Reviewer.
Source: 14, 19

## Build

### NET-45 Directory.Build.props and .editorconfig
Tier: Rule
A root `Directory.Build.props` with `Nullable` enable, `TreatWarningsAsErrors`, `AnalysisLevel` latest-recommended, `EnforceCodeStyleInBuild`, `NuGetAudit` with `NuGetAuditMode=all` (vulnerabilities as errors), Central Package Management (`Directory.Packages.props`), BannedApiAnalyzers and VS Threading analyzers; a shared `.editorconfig` with CA1502 at 3 (CA1502 config file), CA1852, IDE0290 off. Written by `/toolkit:init` or the Scaffolder from the plugin's templates.
Why: implements STR-16, STR-01, SEC-11.
Check: the committed files themselves.
Source: 14, 20, 25, 26

### NET-46 Complexity is CA1502's count
Tier: Rule
Cyclomatic complexity is measured by CA1502 at 3 (build error); a suppression needs a `Justification` (STR-15).
Why: implements STR-01, STR-02.
Check: CA1502; Opengrep `dotnet/suppression-needs-reason` (`#pragma warning disable` without `// reason`, `[SuppressMessage]` without `Justification`).
Source: 14, 31

### NET-47 Optional analyzers
Tier: Preference
Meziantou, Roslynator and JetBrains InspectCode (only when `.DotSettings` exist) are optional catalogue entries, never recommended by default. `SonarAnalyzer.CSharp` is not used.
Why: overlapping rules add noise; Sonar's licence may forbid an agent reading its output.
Check: Tool Catalogue.
Source: 25, 31
