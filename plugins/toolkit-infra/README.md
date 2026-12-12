# toolkit-infra

Infrastructure: Kubernetes (Kustomize) and Bicep conventions, scaffolder and policy templates.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Knowledge skill `kubernetes` (`skills/kubernetes/SKILL.md`) | Skill | Automatically, by its description (manifests, `kustomization.yaml`, overlays); or `/toolkit-infra:kubernetes`. The `toolkit` hint hook also names it while this plugin is enabled (e.g. `Kustomize`, `overlay`, `pod`, `namespace`, `ConfigMap`) | The request; the repo's Profile cache: `kubernetes.md` (no areas), the `core/` files it cites, `project.md` | Nothing. Tells the agent what to read and the how-to that is not a principle: check with `kustomize build`, `kube-linter lint` and `conftest test` locally, never `kubectl apply` or anything against a cluster; images only by digest via the pipeline; explanations cite K8S IDs | "Add a PodDisruptionBudget for the orders API" → loads, reads `kubernetes.md` |
| Knowledge skill `bicep` (`skills/bicep/SKILL.md`) | Skill | Automatically, by its description (`.bicep`, `bicepconfig.json`, `ps-rule.yaml`, a request naming Bicep, an Azure resource or a resource group); or `/toolkit-infra:bicep`. The hint hook also names it (e.g. `Bicep`, `resource group`, `Azure`, `Key Vault`, `private endpoint`) | The request; the repo's Profile cache: `bicep.md` (no areas), the `core/` files it cites, `project.md` | Nothing. Tells the agent to check offline only (`bicep lint`, `bicep build`, PSRule expanding Bicep locally) and **never to run `az` or anything reaching an Azure subscription without the user's explicit permission for that run**; names over Azure limits are proposed and asked; explanations cite BCP IDs | "Add a Key Vault for the shop's dev environment in Bicep" → loads, reads `bicep.md` |

Evals: `scripts/eval-stack.sh toolkit-infra --ablation none --runs 1 --scaffold --trust-plugin --no-publish` (from the repo root). The eval agents get Read, Glob, Grep and Skill only: no shell, so no `az`.
