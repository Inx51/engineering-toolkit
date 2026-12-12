# The Go lint config

Committed config is the enforcement (TLS-05). The templates are in `${CLAUDE_SKILL_DIR}/templates/`.

## What goes where

| Template | Goes to | Enforces |
|---|---|---|
| `.golangci.yml` | module root (beside `go.mod`) | golangci-lint v2: errcheck with blanks (GO-10), cyclop 6 (GO-30), funlen 25 (GO-31), contextcheck and revive's ctx-first (GO-17), errorlint and ST1005 (GO-11), gochecknoglobals and gochecknoinits (GO-15), forbidigo on `os.Getenv` and `time.Now` outside `cmd/` and `internal/platform/` (GO-21, GO-22), depguard on fx outside `module.go` and on banned libraries (GO-03, GO-04, GO-42, GO-44, OBS-01, PAT-12), recvcheck and gocritic `ptrToRefParam` (GO-14), revive naming and stutter (GO-32), sloglint (GO-42), nolintlint (STR-15), gosec; gofmt and goimports |
| `.go-arch-lint.yml` | module root | a Module imports other Modules' `contracts` only; `contracts` import nothing of the project but `internal/platform` (MOD-08, GO-01, GO-02) |
| `opengrep/go/*.yaml` | `.toolkit/opengrep/go/` | the Opengrep rules the `toolkit` hook runs after every write: no `return nil, nil` (GO-11), no `context.Context` struct field (GO-17) |

Also make sure `.toolkit/.gitignore` exists and contains `cache/`.

## `.go-arch-lint.yml` per Module

The template has two sections marked `# {module} begin` / `# {module} end`: one under `components`, one under `deps`. Write each section once per Module with `{module}` replaced by the Module's package name, and leave the markers out. When adding a Module to an existing file, add its two entries next to the others. go-arch-lint fails on a component whose folder doesn't exist, so add a Module's entries in the change that creates its package.

## Rules

- **Never overwrite a file that exists.** Compare it with the template and show the user the settings it lacks; add them only after a yes. An existing repo may defer a rule instead (TLS-08): that answer goes into the project Profile with its reason.
- The templates were tested with golangci-lint 2.16.0 and go-arch-lint 1.19.3; pin those in CI and let Renovate move them (DLV-13).
- sloglint's camelCase keys read initialisms as words: log `"orderId"`, not `"orderID"`, even though Go identifiers keep `ID` (GO-32 is about identifiers, GO-42 about log keys).
- nolintlint reports a `//nolint` without a reason only once the line has no other findings: name every linter the line silences.
- After copying, run `golangci-lint run` and `go-arch-lint check`. An existing codebase may now fail on many rules: list the counts per linter and ask whether to fix, or defer per rule (TLS-08). Don't fix a whole codebase unasked.
- A project Profile that retires a principle also removes what enforces it: the linter or its setting in `.golangci.yml`, the depguard entry, or the Opengrep rule file, with the reason as a comment.
