---
name: scaffold
description: "Creates Go building blocks: a new service (single service or modular monolith, cmd/ + internal/), a Module (internal/{module} with module.go and contracts), an HTTP handler from openapi.yaml, a consumer, tests, and the lint config (.golangci.yml, .go-arch-lint.yml, Opengrep rules). Use when asked to create, add or set up a new Go service, Module, handler, endpoint, consumer or test, or to add the toolkit's Go config to a repo."
---

# Go Scaffolder

## 1. Read first

From the Profile cache of the repo you scaffold in (`.toolkit/cache/profile/` at its root):

- `go.md` (every GO principle)
- `core/modules.md`, `core/testing.md`, and `core/api.md` for a handler or `core/messaging.md` for a consumer
- `project.md` (earlier answers, such as the Go module path or the migration tool)

No cache, or no `go.md` in it: tell the user that a new session with `toolkit-go` enabled builds it, and stop. Each file holds every listed Profile's part; the later part wins, so a project Profile may change or retire what the recipes below assume. Follow the Profile, not the recipe, where they differ.

## 2. Work out what to create

| Asked for | Recipe |
|---|---|
| a new service or system | [references/system.md](references/system.md) |
| a Module | [references/module.md](references/module.md) |
| a handler or endpoint | [references/handler.md](references/handler.md) |
| a consumer of an event or command | [references/consumer.md](references/consumer.md) |
| tests, test helpers | [references/tests.md](references/tests.md) |
| the lint config only (also `/toolkit:init`) | [references/config.md](references/config.md) |

- **An existing repo keeps its shape and names** (MOD-04): read `go.mod`, `cmd/` and `internal/` first and match them.
- **A new system**: the shape comes from the number of business capabilities with their own data (MOD-02). If the user or the Advisor hasn't settled it, state the shape and that signal in one line and wait (MOD-03).
- **Missing answers** (Go module path, Module name, migration tool, OIDC library): ask once, all together. Record each new answer in the project Profile (section 5).

## 3. Show the plan, wait for a yes

List every package, file and config you will create or copy, and the first failing test. Nothing is written until the user says yes.

A plan holding an ADR-worthy choice (DEC-01) hands that choice to `toolkit:adr` first: a package, image, external service or approach the user asked for beyond the recipe, or a shape against the MOD-02 signal. What the recipe itself adds, and catalogue `default`s, never need one.

## 4. Build it test-first

- `go.mod`, config and test files first: the TDD gate never blocks `go.mod`, `go.sum`, `*_test.go`, `*.gen.go` or `migrations/`.
- Then the acceptance test for the first behaviour (`acceptance_*_test.go`, Given/When/Then, through HTTP for a handler), run `go test -tags acceptance ./...`, show it red (a compile error counts), and only then write the production code it demands (TST-01, TST-03). The acceptance test is never changed to make code pass (TST-02).
- One behaviour at a time; refactor only after green (`echo tdd:refactor`).
- A new Module gets its `.go-arch-lint.yml` entries in the same change ([references/config.md](references/config.md)).
- Finish with `go test ./...`, `go test -tags acceptance ./...`, `golangci-lint run` and `go-arch-lint check` clean. Fix findings; a `//nolint` needs the linter name and a reason.

## 5. Record new answers

Answers the Profile didn't hold go into the project Profile, so nobody is asked twice: add a line under `## Answers` in `.toolkit/profile/PROFILE.md` (e.g. `- Go module path: github.com/acme/shop (scaffold, 2026-12-12)`). No project Profile yet: create `.toolkit/profile/profile.json` (`{ "name": "<repo>", "prefix": "<SHORT>" }`) and `PROFILE.md`, and add `{ "path": ".toolkit/profile" }` after `"default"` in `.toolkit/profiles.json` (create it as `{ "profiles": ["default", { "path": ".toolkit/profile" }] }`). Tell the user a new session loads it.

## Explaining a choice

Cite the principle ID (e.g. `GO-03`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask before acting.
