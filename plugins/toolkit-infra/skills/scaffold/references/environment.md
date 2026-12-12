# A new environment

Environment names and count are a project answer (K8S-10, BCP-10). Adding one also adds it to `project.md`'s answer (SKILL.md section 5). Ask first which existing environment the new one is copied from, and what differs (size, replicas, SKUs, regions, the subscription).

## Kubernetes

- One new `overlays/{env}/` per Host, copied from the chosen environment's overlay, plus `namespace/overlays/{env}/`. Change the namespace (`{system}-{env}`), keep the placeholder digest (the pipeline promotes by commit, DLV-07), and apply what differs: replicas, the resources patch, components, ConfigMap literals. Feature flags stay on only in `dev` (FLG-03).
- Checks: the [host.md](host.md) checks for every new overlay.

## Bicep

A full copy of the folder tree per environment, no parameters for environment differences (BCP-10).

- Copy the chosen environment's subscription folder to the new environment's subscription (default one subscription per environment; the mapping is a `project.md` answer, ask when missing). Rename every folder, resource name and `environment` tag value that carries the environment token, e.g. `shop-dev-rg` → `shop-test-rg`, `shopdevordersst` → `shoptestordersst` (BCP-20). Check each renamed name against the Azure limits again.
- Apply what differs (SKUs, redundancy, retention), and nothing else: the diff between two environment folders shows exactly what differs.
- `ps-rule.yaml`'s name formats list the environment tokens (`(dev|test|prod)`): add the new one.
- Checks: the [bicep-resource.md](bicep-resource.md) checks on the new tree. No `az`, no `what-if`.
