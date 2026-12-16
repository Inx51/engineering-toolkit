# Profile `bicep`

Azure infrastructure in Bicep, in its own repo, deployed by the IaC pipeline; folders read like the Azure portal. Read after `core`. It is read while the `toolkit-infra` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`PROFILE.md`](PROFILE.md) | `BCP` | All Bicep principles (no areas; cached whole as `bicep.md`) |

## Settings

None of its own.

## Used by

[`toolkit-infra:bicep`](../../../../toolkit-infra/skills/bicep/README.md) and the [infra Scaffolder](../../../../toolkit-infra/skills/scaffold/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
