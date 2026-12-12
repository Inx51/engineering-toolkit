# A new service or system

The shape is settled before anything is created (MOD-02, MOD-03). `{module path}` is the Go module path (e.g. `github.com/acme/shop`), `{host}` the binary's name.

## Every shape

- `go.mod` with the module path and the `go` version the user runs (`go version`); `go mod tidy` after each new import.
- The lint config ([config.md](config.md)).
- `.env` committed (defaults, no secrets), `.local.env` in `.gitignore` (GO-21).
- `compose.yaml` for local dependencies; Testcontainers in tests (GO-62). A devcontainer or `air` only when asked.
- A `Dockerfile` building with `CGO_ENABLED=0` onto distroless nonroot (GO-60).

## Small workload (worker, CLI, function)

`cmd/{host}/main.go` plus one package `internal/{name}/`. No contracts, fx or Modules unless the user asks.

## Single service (MOD-06)

```
cmd/{host}/main.go              # fx.New(...).Run()
cmd/{host}/main_test.go         # fx.ValidateApp (GO-04)
internal/{service}/             # the service's one Module (module.md), contracts included
internal/platform/{name}/       # Framework Libraries when first needed (GO-01)
openapi.yaml                    # the API's source (GO-40)
```

The service is built as one Module, so it can join a modular monolith later unchanged.

## Modular monolith

```
cmd/{host}/main.go              # composes the Modules
cmd/{host}/main_test.go
internal/{module}/…             # one package per Module (module.md)
internal/platform/{name}/
openapi.yaml
```

Create the Modules the user named (one per business capability with its own data), each by [module.md](module.md).

## main.go (both service shapes)

- The only place that reads the process environment directly, calls `time.Now` to supply the clock, and sets the OpenTelemetry globals (GO-15, GO-21, GO-22).
- `fx.New(...)` with the telemetry Module first so it stops last, then `internal/platform` Modules, then each `{module}.Module()`; a bounded `fx.StopTimeout`; `app.Run()` handles signals (GO-16).
- Supply an `*slog.Logger` (JSON handler) and `func() time.Time`; every package takes them as parameters (GO-22, GO-42).
- Auth middleware with the project's OIDC/JWT library, deny by default (GO-44, SEC-02); `/alive` and `/health`, not public (GO-43, OBS-08).

## First behaviour

The first failing test is an acceptance test against the server: an unauthenticated call to the first endpoint answers 401 (SEC-12), or `/health` answers 200 when the user has no endpoint yet. Next to it, the `fx.ValidateApp` test for `cmd/{host}`.
