# A new system

The shape is settled before anything is created (MOD-02, MOD-03). Names below use `{Prefix}` (the solution prefix, e.g. `Acme`).

## Every shape

- `{Prefix}.slnx` at the root, solution folders mirroring the disk folders.
- The build config ([config.md](config.md)).
- `global.json` from the templates, plus an `sdk` section pinning the SDK the user runs (`dotnet --version`), `rollForward: latestFeature`.

## Small workload (function, worker, CLI)

One project, `src/{Prefix}.{Name}/`, plus its `.Tests`. No Contracts, Modules or Aspire unless the user asks. Features, when there is more than one, go under `Features/`.

## Single-project service (MOD-06)

```
src/{Prefix}.{Service}/                 # the Host: Program.cs, Features/{Slice}/, Common/
src/{Prefix}.{Service}.Contracts/       # request/response models, published events
src/{Prefix}.{Service}.Tests/           # Acceptance/, Unit/, Architecture/
src/{Prefix}.{Service}.TestSupport/     # WebApplicationFactory fixture, Testcontainers, Respawn
src/{Prefix}.ServiceDefaults/           # telemetry, health, resilience, auth wiring (NET-70, NET-65)
src/{Prefix}.AppHost/                   # Aspire (NET-11)
```

Slices use the same layout as a Module ([slice.md](slice.md)): always `Features/{Slice}/`, never at the project root, so the service can become a Module later. The MessageBus only when it exchanges messages with other systems.

## Modular monolith

```
src/Hosts/{Prefix}.{Host}/              # composes Modules: builder.Services.Add{Module}(config); app.Use{Module}()
src/Hosts/{Prefix}.{Host}.TestSupport/
src/Modules/{Module}/…                  # one folder per Module (module.md)
src/Framework/{Name}/{Name}/            # Framework Libraries when first needed (NET-02)
src/{Prefix}.ServiceDefaults/
src/{Prefix}.AppHost/
```

Create the Modules the user named (one per business capability with its own data), each by [module.md](module.md).

## Host wiring (both service shapes)

- `builder.AddServiceDefaults()` first; `ValidateOnBuild` and `ValidateScopes` on (NET-11).
- Authentication and a fallback policy requiring an authenticated user (NET-65, SEC-02); hardening middleware (NET-67); built-in OpenAPI committed (NET-60).
- `app.MapDefaultEndpoints()` for `/alive` and `/health` (OBS-08).
- `ServiceDefaults` holds the OpenTelemetry wiring with exporters chosen by configuration (NET-70), the `IClaimsTransformation` mapping provider claims to `permission` claims (NET-65), and the resilience defaults.

## First behaviour

The first failing test is an acceptance test against the Host: an unauthenticated call to the first endpoint answers 401 (SEC-12), or `/health` answers 200 when the user has no endpoint yet.
