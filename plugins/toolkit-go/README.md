# toolkit-go

Go stack: Go conventions, scaffolder and config templates.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Knowledge skill `go` (`skills/go/SKILL.md`) | Skill | Automatically, by its description (Go files, `go.mod`, or a request naming Go, golang, goroutines, fx); or `/toolkit-go:go`. The `toolkit` hint hook also names it while this plugin is enabled (Go-specific words like `golang`, `go.mod`, `in Go`; bare "go" is not a keyword, so "go ahead" stays silent) | The request; the repo's Profile cache: `go.md` (the Go Profile has no areas), the `core/` files it cites, `project.md` | Nothing. Tells the agent what to read before acting and the how-to that is not a principle (`go test`, `golangci-lint run`, `go-arch-lint check`, Gremlins); explanations cite GO IDs; conflicts are asked. No `go.md` cache: tells the user a new session builds it | "Give the Order struct a CancelledAt timestamp" in a Go repo → loads, reads `go.md` |

Evals: `scripts/eval-stack.sh toolkit-go --ablation none --runs 1 --scaffold --trust-plugin --no-publish` (from the repo root).
