# Scaffolder `toolkit-infra:scaffold`

Creates infrastructure: a Kustomize Host folder (base, components, one overlay per environment) and its namespace folder; Bicep resource groups, resources with their satellites, or a full environment copy; and the policy and lint config (`.kube-linter.yaml`, `policy/*.rego`, `bicepconfig.json`, `ps-rule.yaml`).

## How it starts

Automatically, by its description, `/toolkit-infra:scaffold`, or `/toolkit:init` (config only).

## What it reads

- `kubernetes.md` or `bicep.md`, `core/delivery.md`, `core/security.md`, `core/observability.md`, `project.md`
- the repo's existing Host, subscription and resource-group folders (an existing layout is kept)

## What it does and writes

- Shows the plan and waits for a yes; one plan per repo (Kubernetes and Bicep live in separate repos).
- Checks offline only (`kustomize build` + kube-linter + conftest; `bicep lint`/`build` + PSRule) and fixes every finding; loosening a default needs a written reason and the user's yes.

## Example

"Add a Key Vault for the orders API" in the Bicep repo → plans the vault with its private endpoint, diagnostics and role assignment per environment, waits, then checks it offline.

## See also

- [`SKILL.md`](SKILL.md), recipes in [`references/`](references/)
- [`kubernetes` Profile](../../../toolkit/profiles/default/kubernetes/README.md)
- [`bicep` Profile](../../../toolkit/profiles/default/bicep/README.md)
- [toolkit-infra plugin](../../README.md)
