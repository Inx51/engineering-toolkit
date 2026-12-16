# Knowledge skill `toolkit-go:go`

Go conventions: the intent of every `core` principle carried over in Go idiom (errors as values, context first, small interfaces where used), with golangci-lint, go-arch-lint, govulncheck and Gremlins.

## How it starts

Automatically, by its description (Go files, `go.mod`, or a request naming Go), or `/toolkit-go:go`. The skill-hints hook names it for Go-specific words (`golang`, `go.mod`, `in Go`; bare "go" is not a keyword).

## What it reads

- `go.md` from the Profile cache (the Go Profile has no areas)
- the `core/` files it cites, `project.md`

## What it does and writes

- Nothing. It tells the agent what to read and the how-to (`go test`, `golangci-lint run`, `go-arch-lint check`, Gremlins); explanations cite GO IDs.
- No Profile cache in the repo: tells the user a new session builds it.

## Example

"Give the Order struct a CancelledAt timestamp" in a Go repo → reads `go.md`.

## See also

- [`SKILL.md`](SKILL.md)
- [`go` Profile](../../../toolkit/profiles/default/go/README.md)
- [toolkit-go plugin](../../README.md)
