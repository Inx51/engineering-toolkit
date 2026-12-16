# Knowledge skill `toolkit-infra:kubernetes`

Kubernetes manifests with Kustomize (base, components, an overlay per environment), deployed by the IaC pipeline. Checked offline only; never `kubectl` against a cluster.

## How it starts

Automatically, by its description (manifests, `kustomization.yaml`, overlays), or `/toolkit-infra:kubernetes`. The skill-hints hook names it for `Kustomize`, `overlay`, `pod`, `namespace`, `ConfigMap`.

## What it reads

- `kubernetes.md` from the Profile cache (no areas)
- the `core/` files it cites, `project.md`

## What it does and writes

- Nothing. It tells the agent to check with `kustomize build`, `kube-linter lint` and `conftest test` locally; images only by digest via the pipeline; explanations cite K8S IDs.
- No Profile cache in the repo: tells the user a new session builds it.

## Example

"Add a PodDisruptionBudget for the orders API" → reads `kubernetes.md`.

## See also

- [`SKILL.md`](SKILL.md)
- [`kubernetes` Profile](../../../toolkit/profiles/default/kubernetes/README.md)
- [toolkit-infra plugin](../../README.md)
