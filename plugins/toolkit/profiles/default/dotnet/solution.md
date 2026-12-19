# .NET solution layout (`NET` 01–19)

### NET-01 Module projects
Tier: Rule
A Module is `{Prefix}.Module.{Module}` plus `{Prefix}.Module.{Module}.Contracts`, optional `.Abstractions` (created only when needed) and `.Tests`, all in a solution folder and disk folder named after the Module: `src/Modules/{Module}/…`. A single-project service is `{Prefix}.{Service}` + `{Prefix}.{Service}.Contracts`.
Why: names and folders show the boundary at a glance (MOD-08).
Check: ArchUnitNET architecture tests; Reviewer.
Source: 04, 08

### NET-02 Framework Library projects
Tier: Rule
A Framework Library lives in `src/Framework/{Name}/` with a solution folder of the same name: `{Name}` (e.g. `MessageBus/MessageBus`, `Results/Results`, `Guards/Guards`, `Specifications/Specifications`, `Hal/Hal`), its `{Name}.Tests`, a `{Name}.Contracts` only when something must depend on its types without the implementation, and transports or adapters as their own projects later (e.g. `MessageBus.AzureServiceBus`). It references no Module.
Why: implements MOD-18.
Check: ArchUnitNET.
Source: 04, 05, 11

### NET-03 Folders inside a Module
Tier: Default
Every Feature Slice is a `Features/{Slice}/` folder, always wrapped in `Features/` (a single-project service too, never at the project root), with the namespace following the folders (`{Project}.Features.{Slice}.Endpoints`). `Common/` holds code shared by two or more slices. Inside slices and `Common/`, PascalCase plural pattern folders: `Endpoints/`, `Repositories/`, `Specifications/`, `Consumers/`, `Events/`, `Commands/`, `Mappings/`, `Extensions/`, `Models/Requests/`, `Models/Responses/`, `Services/`, `Builders/`, `Enums/`, `Constants/`, … EF Core in `Common/Database/`: the `DbContext`, `Entities/`, `Migrations/`, `EntityTypeConfigurations/`.
Why: implements MOD-12.
Check: Reviewer.
Source: 04, 14

### NET-04 Registration extension methods
Tier: Rule
A Module exposes `public static IServiceCollection Add{Module}(this IServiceCollection services, IConfiguration configuration)` in `Extensions/ServiceCollectionExtensions.cs` and `public static IEndpointRouteBuilder Use{Module}(this IEndpointRouteBuilder endpoints)` in `Extensions/EndpointRouteBuilderExtensions.cs`. Each slice has `internal` `Add{Slice}`/`Use{Slice}` in its own `Features/{Slice}/Extensions/` folder (+ `ModuleBusBuilderExtensions` for consumers), called by the Module's pair. Registration never extends the host builder, except builder-level setup such as `ServiceDefaults`.
Why: implements MOD-15.
Check: Reviewer; ArchUnitNET (public surface).
Source: 04 (amended by 11), 14

### NET-05 Extension classes
Tier: Rule
An extension class lives in `Extensions/` (mapping classes in `Mappings/`), is named `{ExtendedType}Extensions` (interfaces without the `I`: `IServiceCollection` → `ServiceCollectionExtensions`), sits in a file of the same name, and only extends that one type; a class extending two types is split. A mapping is recognised by what it does (PAT-10), not its name.
Why: extension methods are found by the type they extend.
Check: Reviewer.
Source: 14 (amended by 11)

### NET-06 Contracts are interfaces, implemented per Module
Tier: Rule
`.Contracts` holds interfaces only: `Events/I{Name}V{n}` (events this Module publishes), `Commands/I{Name}V{n}` (commands it receives), the public API `I{Module}Service` at the root (no `V1` suffix; a breaking change adds `I{Module}ServiceV2`), and `Models/Responses/` (+ `Models/Requests/`) for the types it uses. Every Module using a contract implements it itself as `internal sealed record {Name}V{n}` (drop only the `I`) in the slice's `Events/`, `Commands/` or `Models/`. Publisher side: constructor from the domain object; receiver side: a constructor with a parameter per property. Endpoint-only request/response models stay internal in the slice. Exception: gRPC `.proto` files live in `.Contracts` (API-01).
Why: implements MOD-09 and MOD-10.
Check: ArchUnitNET (only interfaces in `.Contracts`); Reviewer.
Source: 04, 09, 10, 18

### NET-07 Public API implementation
Tier: Rule
The Module implements `I{Module}Service` in `Services/{Module}Service.cs` and registers it in `Add{Module}()`. Methods return `Task<Result<T>>` and take `CancellationToken ct` last; signatures use only `.Contracts` and BCL types. After extraction each caller writes an `HttpClient` implementation of the same interface (e.g. `Clients/{Module}/{Module}HttpClient.cs`), deserialising into its own records.
Why: implements MSG-01, MSG-02, MSG-04.
Check: Reviewer.
Source: 10

### NET-08 Endpoints are classes with HandleAsync
Tier: Rule
Minimal API. An endpoint is `Features/{Slice}/Endpoints/{Slice}Endpoint.cs`: an `internal sealed` class with injected services and `HandleAsync(...)` returning `IResult` via `TypedResults` (with `.Produces<T>()`), registered scoped and mapped in `Use{Slice}()` with `[FromServices]`. `HttpContext` is bound as a parameter, never via `IHttpContextAccessor`.
Why: implements PAT-01 and SEC-06.
Check: Reviewer; BannedApiAnalyzers (`IHttpContextAccessor` in Modules).
Source: 09, 18, 20

### NET-09 Specifications for every query
Tier: Rule
Repository methods build a hand-rolled **Specification** (in `Common/Specifications/`, written against DB Entities, deriving from `Specification<T>` in the `Specifications` Framework Library); all queries ("Get") use it.
Why: implements PAT-04; query logic is named and testable.
Check: Reviewer.
Source: 09

### NET-10 Options
Tier: Rule
Configuration via the Options pattern, registered in the Module that uses it: the options class has `public const string SectionName`; `services.AddOptions<T>().BindConfiguration(T.SectionName).ValidateDataAnnotations().ValidateOnStart()`. No `IConfiguration[...]` in feature code.
Why: implements PAT-09.
Check: BannedApiAnalyzers / Opengrep; Reviewer.
Source: 09

### NET-11 Hosts and Aspire
Tier: Default
Local development runs through a .NET Aspire AppHost; each Host references `ServiceDefaults` (telemetry, health, resilience, auth wiring). Hosts turn on `ValidateOnBuild` and `ValidateScopes`.
Why: one command starts the system; MSG-05.
Check: Reviewer.
Source: 10, 19, 23

### NET-12 Database access
Tier: Default
EF Core with one `DbContext` per Module and its own schema (`HasDefaultSchema`); SQL Server/Azure SQL by default, PostgreSQL when the project uses it; never the EF InMemory provider. Migrations per Module in `Common/Database/Migrations/`, applied at startup by an `IHostedLifecycleService` relying on EF Core's migration lock. Entra authentication via the workload identity, no passwords.
Why: implements MOD-11, DLV-14, SEC-07.
Check: Reviewer.
Source: 04, 05, 20, 21
