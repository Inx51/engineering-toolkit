---
name: kubernetes
description: "Kubernetes with Kustomize: one folder per Host with base/components/overlays, images by digest in overlays, namespaces, ConfigMaps and referenced Secrets, probes and resources, hardened pods and NetworkPolicies, kube-linter and conftest policies. Use when writing or changing Kubernetes manifests, kustomization.yaml, overlays, Helm usage or the cluster-side config of a Host. Not for Azure resources in Bicep (the bicep skill) or Dockerfiles and pipelines (delivery)."
---

# Kubernetes

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `kubernetes.md`: every K8S principle, whatever the task touches (the Kubernetes Profile has no area files).
- The `core/` file a K8S principle cites, when the task needs the reason behind it: `core/delivery.md` for digests, GitOps and promotion, `core/security.md` for least privilege and secrets, `core/observability.md` for probes, `core/flags.md` for flags in overlays.
- `project.md` (this repo's and its system's answers: environments, secret mechanism, cluster type and auth).

`kubernetes.md` holds every listed Profile's part, in reading order; on the same topic the later part wins, so a project Profile can retire or change a K8S principle. No cache folder, or no `kubernetes.md` in it, means the loader has not run with `toolkit-infra` enabled in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **Check locally, never against a cluster**: `kustomize build <host>/overlays/<env>` for every overlay you touch, then `kube-linter lint` and `conftest test` on the built output, from the repo root where `.kube-linter.yaml` and `policy/` live. Never run `kubectl apply`, `kubectl` against a context, or anything that changes a cluster; deployment is the IaC pipeline's (DLV-08), and the user applies by hand only when they say so.
- **A new Host folder, overlay or component** is the `toolkit-infra:scaffold` skill's job; use it rather than creating the folders by hand.
- **Look before adding**: match the repo's existing Host folders, overlay names and components before writing a new one. Environments come from `project.md`; never invent one.
- **Images**: never write a tag; the pipeline sets the digest with `kustomize edit set image` (K8S-04). A placeholder digest in a new overlay is replaced by the first pipeline run.
- **kube-linter or conftest findings** name a check or policy; the principle it enforces is in the Profile's `Check:` lines. Fix the manifest; loosening a K8S-40 setting needs an explicit patch with the reason (for kube-linter, the ignore annotation's value) and the user's yes (K8S-41).

## Explaining a choice

Cite the principle ID (e.g. `K8S-40`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
