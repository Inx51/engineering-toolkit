# Scaffolder `toolkit-go:scaffold`

Creates Go building blocks: a service, a Module (`internal/{module}` with `module.go` and `contracts/`), handlers, consumers, tests, and the lint config (`.golangci.yml`, `.go-arch-lint.yml`, Opengrep rules).

## How it starts

Automatically, by its description, `/toolkit-go:scaffold`, the Advisor's hand-over, or `/toolkit:init` (config only).

## What it reads

- `go.md`, `core/modules.md`, `core/testing.md`, `core/api.md` or `core/messaging.md`, `project.md`
- the existing `go.mod`, `cmd/` and `internal/`

## What it does and writes

- Shows the plan and waits for a yes; ADR-worthy choices go to `toolkit:adr` first.
- Copies config without overwriting, then builds test-first through the TDD gate; new answers (e.g. the module path) under `## Answers` in the project Profile.

## Example

"Add a payment module" → plans `internal/payment/`, the arch-lint entries and the wiring in `cmd/api/main.go`, waits, then starts with a red test.

## See also

- [`SKILL.md`](SKILL.md), recipes in [`references/`](references/)
- [`go` Profile](../../../toolkit/profiles/default/go/README.md)
- [toolkit-go plugin](../../README.md)
