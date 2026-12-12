---
name: go
description: "Go conventions: cmd/ + internal/{module} layout, contracts packages, uber-go/fx wiring, (T, error) and typed error kinds, context, slog, handlers, testify tests, Gremlins, golangci-lint and go-arch-lint. Use when writing or changing Go code, go.mod or go.sum, or when a request names Go, golang, goroutines or fx. Not for language-neutral design questions (what a Module is, whether to split one)."
---

# Go

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `go.md`: every GO principle, whatever the task touches (the Go Profile has no area files).
- The `core/` file each GO principle cites (`Implements:` or `Overrides:`), when the task needs the reason behind it. A GO entry that says `Overrides {ID}` wins over that core principle for Go code; the intent of the core principle still holds.
- `project.md` (this repo's and its system's answers).

`go.md` holds every listed Profile's part, in reading order; on the same topic the later part wins, so a project Profile can retire or change a GO principle. The `dotnet/` files never apply to Go code. No cache folder, or no `go.md` in it, means the loader has not run with `toolkit-go` enabled in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **Run things** from the module root (the folder holding `go.mod`): `go test ./...` for unit tests, `go test -tags acceptance ./...` for acceptance tests too, `golangci-lint run`, `go-arch-lint check`, and Gremlins as `mutation_gate.commands` in `.toolkit/cache/settings.json` names it. Lint findings fail the build; fix them, and a `//nolint` needs the linter name and a reason.
- **A new service, Module or handler** is the `toolkit-go:scaffold` skill's job; use it rather than creating the packages by hand.
- **Look before adding**: match the repo's existing `internal/` layout, `module.go` wiring and `internal/platform/` packages before writing a new one.
- **Linter, go-arch-lint or Opengrep findings** name a rule; the principle it enforces is in the Profile's `Check:` lines. Fix the code, don't silence the rule.

## Explaining a choice

Cite the principle ID (e.g. `GO-10`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
