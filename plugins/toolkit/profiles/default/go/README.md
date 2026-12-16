# Profile `go`

How the `core` principles are carried out in Go: the intent of every `core` principle carries over, Go idiom decides the form (an entry says `Overrides {ID}` where the form differs). Read after `core`. It is read while the `toolkit-go` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`principles.md`](principles.md) | `GO` | All Go principles (the Profile has no areas; it is cached whole as `go.md`) |

[`PROFILE.md`](PROFILE.md) opens the Profile.

## Settings

[`settings.json`](settings.json): The Go test command, globs, the Gremlins mutation command, the Opengrep rules, and the `go` manifests (`go.mod`) for the ADR prompt.

## Used by

[`toolkit-go:go`](../../../../toolkit-go/skills/go/README.md) and the [Go Scaffolder](../../../../toolkit-go/skills/scaffold/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
