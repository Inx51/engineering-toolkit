# A Module

A Module is one business capability with its own data (MOD-07, MOD-11). `{module}` = lowercase singular package name as the user names it (e.g. `payment`); no `common` or `util` packages (GO-01).

## Packages (GO-01, GO-02)

```
internal/{module}/
  module.go              # func Module() fx.Option: the only file here that imports fx (GO-03)
  config.go              # Config struct with Validate(), parsed with caarlos0/env (GO-21)
  repository.go          # intent-named methods, plain SQL or sqlc (PAT-04, GO-20)
  mapping.go             # hand-written mapping functions (PAT-10)
  migrations/            # embedded SQL, own schema (GO-23, MOD-11)
  contracts/contracts.go # what other Modules may use
  features/{slice}/      # one package per Feature Slice: handler.go, consumer.go, mapping.go (handler.md, consumer.md)
```

Pattern names are file names. Slices are always packages under `features/`, never files at the Module root. Another Module is reached through its `contracts` package only (MOD-08); go-arch-lint enforces it once the Module's entries are added ([config.md](config.md)).

## module.go (GO-03)

- `func Module() fx.Option { return fx.Module("{module}", fx.Provide(…), fx.Invoke(…)) }`.
- Constructors stay plain `New…(deps…) (*T, error)` functions; no `fx.In`/`fx.Out` structs (GO-12).
- `Config` is parsed and validated in a provider here, so a bad environment fails at startup (PAT-09).
- Migrations run in an `fx.Lifecycle` `OnStart` hook with a lock, with the tool recorded in the project Profile (goose or golang-migrate; ask if unrecorded) (GO-23, DLV-14).

## contracts (GO-02)

- Versioned wire-name consts: `const OrderPlacedV1 = "OrderPlacedV1"`.
- A `Service` interface (no `I` prefix) only when other Modules read from this one (MSG-01); methods take `ctx context.Context` first and return `(T, error)`.
- Route-pattern consts the Module's HAL links use (GO-40).
- No structs: each side declares its own types (MOD-10).

## Order of work

1. Package folder, `go.mod` changes, `.go-arch-lint.yml` entries: no test needed.
2. Wire `{module}.Module()` into `cmd/{host}/main.go`, driven by the `fx.ValidateApp` test going red, then green (GO-04).
3. The first handler or consumer the user asked for, test-first ([handler.md](handler.md), [consumer.md](consumer.md)).
