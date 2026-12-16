# Profile `kubernetes`

Kubernetes manifests with Kustomize, in their own per-system repo, deployed by the IaC pipeline. Argo CD and cluster add-ons are out of scope. Read after `core`. It is read while the `toolkit-infra` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`PROFILE.md`](PROFILE.md) | `K8S` | All Kubernetes principles (no areas; cached whole as `kubernetes.md`) |

## Settings

None of its own.

## Used by

[`toolkit-infra:kubernetes`](../../../../toolkit-infra/skills/kubernetes/README.md) and the [infra Scaffolder](../../../../toolkit-infra/skills/scaffold/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
