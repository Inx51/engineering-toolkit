# Go (`GO`)

## Shape and Modules

### GO-01 Layout
Tier: Rule
Hosts in `cmd/{host}`; each Module one package `internal/{module}/`, with every Feature Slice its own package `internal/{module}/features/{slice}/` (always wrapped in `features/`, also in a single service; package name = the slice, lowercase); contracts in `internal/{module}/contracts`; Framework Libraries in `internal/platform/{name}`. Pattern names are file names (`repository.go`, `mapping.go`, `consumer.go`). Lowercase singular package names; no `common` or `util` packages.
Overrides MOD-12 (folders → files and packages).
Why: the common Go layout, with the compiler guarding `internal/`.
Check: go-arch-lint (= architecture tests); Reviewer.
Source: 32 (Q9, Q12)

### GO-02 Contracts
Tier: Rule
A Module's `contracts` package holds versioned `const` wire names (`OrderPlacedV1 = "OrderPlacedV1"`), the `Service` interface (no `I` prefix) and route-pattern consts. Each side declares its own structs.
Overrides NET-06 (form); keeps MOD-09, MOD-10.
Why: Go has no interface-for-data idiom; wire names are the contract.
Check: go-arch-lint; Reviewer.
Source: 32 (Q6)

### GO-03 Module registration with fx
Tier: Rule
Each Module exposes `func Module() fx.Option` in `module.go`, the only file in the Module that imports fx; constructors stay plain `New…` functions (no `fx.In`/`fx.Out`); `Config` is provided through fx.
Implements MOD-15, PAT-13.
Why: feature code stays framework-free.
Check: depguard (fx only in `module.go`); Reviewer.
Source: 32 (Q32, Q34)

### GO-04 DI with uber-go/fx
Tier: Default
uber-go/fx is the DI container; each Host has an `fx.ValidateApp` test.
Implements PAT-13, MSG-05.
Why: google/wire is archived; fx is maintained and MIT.
Check: the validation test.
Source: 32 (Q26, Q32)

## Errors and construction

### GO-10 No Result type: (T, error) with typed kinds
Tier: Rule
Functions return `(T, error)`; expected failures use typed error Kinds in `platform/apperr` (the API-05 kinds); one `writeError` maps them to ProblemDetails. `panic` only for bugs and startup misconfiguration. Ignored errors are build errors (errcheck `check-blank`).
Overrides NET-35; implements PAT-07.
Why: Go idiom; errcheck makes "every error handled" mechanical.
Check: errcheck; Reviewer.
Source: 32 (Q4)

### GO-11 Error handling idiom
Tier: Rule
Wrap with `%w`, compare with `errors.Is`/`errors.As`, lowercase messages; comma-ok only for normal absence; never return `nil, nil`.
Why: errors stay inspectable up the stack.
Check: errorlint, ST1005; Opengrep (`go.no-nil-nil`); Reviewer.
Source: 32 (Q27)

### GO-12 New… is the only constructor
Tier: Rule
`New…` is the only constructor name; unexported fields protect invariants; `New…` returns an `error` for invalid input or I/O.
Overrides NET-23 (form); implements STR-08.
Why: Go's one obvious way to build a value.
Check: Reviewer.
Source: 32 (Q5)

### GO-13 Consumer-declared interfaces
Tier: Default
Small interfaces declared by the consumer (1:1 allowed for fakes); providers return concrete types; hand-written fakes.
Overrides STR-09.
Why: "accept interfaces, return structs".
Check: Reviewer.
Source: 32 (Q7)

### GO-14 Pointers and receivers
Tier: Rule
No pointers to interfaces, maps, slices, channels or funcs; one receiver kind per type.
Why: avoids aliasing surprises.
Check: recvcheck, gocritic (ptrToRefParam); Reviewer.
Source: 32 (Q29)

### GO-15 No package-level state or init()
Tier: Rule
No mutable package-level state and no `init()`; OpenTelemetry globals are set only in `main`.
Implements PAT-15.
Why: package state can't be substituted or reset in tests.
Check: gochecknoglobals, gochecknoinits; Reviewer.
Source: 32 (Q8)

### GO-16 Lifecycle and goroutines
Tier: Rule
Lifecycle via `fx.Lifecycle` hooks; `app.Run()` handles signals; a bounded `fx.StopTimeout`; telemetry is registered first so it flushes last. Every goroutine has an owner, a stop path and a bounded shutdown.
Why: graceful shutdown without lost telemetry or leaked goroutines.
Check: Reviewer.
Source: 32 (Q35)

### GO-17 Context
Tier: Rule
`ctx` is the first parameter, always passed on, never stored in a struct; no `context.Background()`/`TODO()` below `main` without a reason.
Implements STR-11.
Why: cancellation reaches every call.
Check: contextcheck, revive (context-as-argument); Opengrep (`go.no-context-in-struct`); Reviewer.
Source: 32 (Q23)

## Data, config, time

### GO-20 No Specification in Go
Tier: Default
Repository methods are intent-named (PAT-04) and use plain SQL or sqlc; no Specification pattern.
Overrides NET-09.
Why: a Specification layer has no Go idiom behind it and adds indirection.
Check: Reviewer.
Source: 32 (Q13)

### GO-21 Configuration from the environment
Tier: Default
Env only: a per-package `Config` struct with `Validate()`, parsed with `caarlos0/env`, provided through fx and validated at startup before serving; `.env` committed (no secrets), `.local.env` ignored; no `os.Getenv` in feature code.
Implements PAT-09.
Why: twelve-factor config, failing fast.
Check: forbidigo (`os.Getenv`); Reviewer.
Source: 32 (Q17)

### GO-22 Time is injected
Tier: Default
Code needing the time takes a `func() time.Time`; `time.Now` only in `main` and platform.
Why: time-dependent logic is testable.
Check: forbidigo (`time.Now`).
Source: 32 (Q21)

### GO-23 Migrations
Tier: Default
SQL migrations embedded in the binary and applied at startup with a lock (goose or golang-migrate, chosen when building).
Implements DLV-14.
Why: one artifact carries its schema.
Check: Reviewer.
Source: 32 (Q24)

## Structure

### GO-30 Complexity counts real branches
Tier: Rule
CC ≤ 3 counts real branches; plain error-propagation guards (`if err != nil { return …, err }`) are excluded. Reviewer-judged, with `cyclop` at ~6 as the build backstop.
Overrides STR-01 (count).
Why: Go's error guards would otherwise make every function "complex".
Check: cyclop (6); Reviewer.
Source: 32 (Q3)

### GO-31 Function length
Tier: Default
funlen 25 lines (no blanks or comments); acceptance tests exempt.
Implements STR-03.
Why: as STR-03.
Check: funlen.
Source: 32 (Q22)

### GO-32 Go naming idiom
Tier: Default
Initialisms in caps (`ID`, `HTTP`), no stutter (`order.Order` not `order.OrderService`), no `Get` prefix, short receivers.
Overrides STR-13 abbreviations list.
Why: idiomatic Go reads as Go.
Check: revive; Reviewer.
Source: 32 (Q11)

### GO-33 Literals, order, docs, embedding
Tier: Rule (keyed literals) / Default (rest)
Keyed struct literals only. `New…` directly after its type; exported before unexported; stepdown helpers. Doc comments only on contract and platform exports. Embedding at most one level, never across Modules.
Implements STR-12, STR-14.
Why: readable, refactor-safe code.
Check: govet `composites`; Reviewer.
Source: 32 (Q24)

## API, messaging, observability, security

### GO-40 OpenAPI spec-first
Tier: Default
A committed `openapi.yaml` is the source; oapi-codegen generates a strict server; drift = regenerate + diff; oasdiff for breaking changes; HAL links from route consts + `hal.Link`.
Overrides NET-60 (code-first).
Why: Go has no reliable code-first generator.
Check: CI drift + oasdiff.
Source: 32 (Q15)

### GO-41 MessageBus failures
Tier: Default
A consumer returns `messagebus.Permanent(err)` → dead-letter; any other error → backoff + jitter; a recovered panic → dead-letter.
Implements MSG-13.
Why: Go's form of "failed Result vs exception".
Check: Reviewer.
Source: 32 (Q16)

### GO-42 slog logging
Tier: Rule
An injected `*slog.Logger`; key-value pairs only, static messages, context-aware calls; camelCase keys; handle an error once; no payloads.
Implements OBS-03.
Why: structured, consistent logs.
Check: sloglint (kv-only, static-msg, context); Reviewer.
Source: 32 (Q18)

### GO-43 Telemetry
Tier: Default
Telemetry always wired (noop providers when no exporter), no span-level config knob; Azure Monitor via OTLP; bounded metric attributes; `/alive` + `/health` not public.
Implements OBS-01, OBS-02, OBS-07, OBS-08.
Why: as core.
Check: Reviewer.
Source: 32 (Q24, Q30)

### GO-44 Auth middleware
Tier: Default
One vetted OIDC/JWT library behind auth middleware, chosen per project; no IdP SDKs.
Implements SEC-01.
Why: as core.
Check: depguard; Reviewer.
Source: 32 (Q24)

### GO-45 Feature flags
Tier: Default
OpenFeature Go SDK, provider per project (a config/env-backed provider by default, confirmed when building).
Implements FLG-04.
Why: Go has no built-in flag library.
Check: Reviewer.
Source: 33

## Tests

### GO-50 Test layout and naming
Tier: Default
Acceptance tests `TestGiven…_When…_Then…` with `// Given/When/Then` in `acceptance_*_test.go` behind `//go:build acceptance`; unit tests `TestX_…` in AAA, untagged, black-box (`package x_test`); stdlib `testing` + testify `require`; one container per package via `TestMain`, reset between tests.
Implements TST-05 … TST-10.
Why: build tags keep `go test ./...` fast and mark the acceptance lock's glob.
Check: Reviewer.
Source: 32 (Q14)

### GO-51 Mutation testing with Gremlins
Tier: Default
Gremlins on the uncommitted changes (`--diff HEAD`) with an efficacy threshold of 80 (pin the 0.x version).
Implements TST-11.
Why: exit codes fit the mutation gate.
Check: mutation gate hook; CI.
Source: 31

## Build and run

### GO-60 Static binaries
Tier: Default
`CGO_ENABLED=0`, a static binary on distroless nonroot; CGO only when forced.
Implements DLV-06.
Why: minimal images.
Check: Reviewer (the Dockerfile).
Source: 32 (Q24)

### GO-61 Vulnerabilities and licences
Tier: Default
govulncheck in text mode as a gate (its `-json`/`sarif` modes exit 0); go-licenses for the allow-list (DLV-11).
Implements SEC-11, DLV-11.
Why: reachability-aware vulnerability checks.
Check: CI step.
Source: 31, 32

### GO-62 Local development
Tier: Preference
`compose.yaml` + Testcontainers; devcontainer and `air` offered, never added unasked.
Why: taste.
Check: —
Source: 32 (Q31)
