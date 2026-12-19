# A Module

A Module is one business capability with its own data (MOD-07, MOD-11). `{Prefix}` = solution prefix, `{Module}` = PascalCase singular or plural as the user names it (e.g. `Payments`).

## Projects (NET-01)

```
src/Modules/{Module}/
  {Prefix}.Module.{Module}/              # implementation, internal by default (NET-20)
  {Prefix}.Module.{Module}.Contracts/    # interfaces only (NET-06)
  {Prefix}.Module.{Module}.Tests/        # Acceptance/, Unit/, Architecture/ (tests.md)
```

`.Abstractions` only when something actually needs it. A solution folder `{Module}` holds all three. The implementation references its own Contracts and the Framework Libraries it uses; another Module's **Contracts only** (MOD-08).

## Inside the implementation (NET-03, NET-04)

```
Extensions/ServiceCollectionExtensions.cs      # public static Add{Module}(this IServiceCollection, IConfiguration)
Extensions/EndpointRouteBuilderExtensions.cs   # public static Use{Module}(this IEndpointRouteBuilder)
Common/Database/{Module}DbContext.cs           # own schema: HasDefaultSchema("{module}") (NET-12)
Common/Database/Entities/
Common/Database/EntityTypeConfigurations/
Common/Database/Migrations/
Services/{Module}Service.cs                    # implements I{Module}Service when other Modules read from it (NET-07)
Features/{Slice}/…                             # one folder per Feature Slice, always under Features/ (slice.md)
```

- `Add{Module}` registers the DbContext, the Options (NET-10), `AddModuleBus<{Module}DbContext>("{module}")` when the Module publishes or consumes (NET-50), the public API, and calls each slice's `Add{Slice}`. `Use{Module}` calls each slice's `Use{Slice}`.
- Migrations run at startup through an `IHostedLifecycleService` (NET-12, DLV-14).
- Wire the Module into the Host: `builder.Services.Add{Module}(builder.Configuration)` and `app.Use{Module}()`.

## Contracts (NET-06)

- `I{Module}Service` at the root, only when other Modules need to read from this one (MSG-01); methods return `Task<Result<T>>` and take `CancellationToken ct` last.
- `Events/I{Name}V1` for each event it publishes; `Commands/I{Name}V1` for commands it receives; `Models/Responses/` and `Models/Requests/` for the types those use.
- Interfaces only. Each Module using a contract writes its own `internal sealed record {Name}V1` in the slice (no positional records, NET-21/22).

## Order of work

1. Projects, references, solution entries, config: no test needed (the gate never blocks them).
2. The architecture tests ([tests.md](tests.md)): red until the Module's assembly exists, then green.
3. The first slice the user asked for, test-first ([slice.md](slice.md)). A Module with no slice yet gets only its registration pair, driven by an acceptance test that the Host starts with the Module registered.
