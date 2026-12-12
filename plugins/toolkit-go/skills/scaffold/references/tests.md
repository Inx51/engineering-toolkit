# Tests

Tests live next to the code (TST-05). Stdlib `testing` with testify `require` (GO-50).

## Kinds

| Kind | File | Package | Runs with |
|---|---|---|---|
| Acceptance | `acceptance_{feature}_test.go`, first line `//go:build acceptance` | `{module}_test` | `go test -tags acceptance ./...` |
| Unit | `{file}_test.go` | `{module}_test` (black-box) | `go test ./...` |
| Host wiring | `cmd/{host}/main_test.go`: `fx.ValidateApp(...)` with the Host's options | `main` | `go test ./...` |

- Acceptance names `TestGiven…_When…_Then…` with `// Given`, `// When`, `// Then` comments (TST-06); unit names `TestX_…` in Arrange/Act/Assert.
- The acceptance lock guards `**/acceptance_*_test.go`: once red, it is not edited to make code pass (TST-02).
- Real edges in acceptance tests: HTTP through `httptest` and the real router, a real database (TST-07).

## Database

One Testcontainers container per package, started in `TestMain` and stopped after `m.Run()`; each test starts from a clean state (truncate the Module's schema, or a transaction rolled back) so no state leaks (TST-10).

## Fakes

Interfaces are declared by the consumer (GO-13), so a fake is a small hand-written struct in the test file or `fakes_test.go` holding state (TST-08). A substitute that records calls only where the interaction itself is the behaviour.

## Architecture

There are no architecture tests in Go: the compiler's `internal/` rule and go-arch-lint replace them (GO-01). A new Module adds its sections to `.go-arch-lint.yml` ([config.md](config.md)), and `go-arch-lint check` runs in CI and the hook.

## Mutation testing

Gremlins runs inside every cycle on the uncommitted changes, as `mutation_gate.commands` in `.toolkit/cache/settings.json` names it (GO-51, TST-11). A mutant that lives gets a test, not a lower threshold.
