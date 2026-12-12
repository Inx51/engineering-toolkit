# A Kubernetes Host folder

One folder per Host, never per Module (K8S-02). The templates are in `${CLAUDE_SKILL_DIR}/templates/kubernetes/`.

## Placeholders

| Placeholder | Value |
|---|---|
| `{host}` | the Host's name, as its app repo names it in kebab case (e.g. `orders-api`); also the Deployment, Service, ServiceAccount and NetworkPolicy name |
| `{system}` | the system name from `project.md` |
| `{env}` | each environment from `project.md` (K8S-10); `local` runs in Aspire and gets no overlay |
| `{registry}` | the image registry from `project.md`; ask when it is missing |

## Files

```
{host}/
  base/                      # host/base: ServiceAccount, Deployment, Service, NetworkPolicy, kustomization.yaml
  components/hpa/            # host/components/hpa, only when an overlay scales out
  components/pdb/            # host/components/pdb, with more than one replica
  overlays/{env}/            # host/overlays/env, one copy per environment, folder named after it
namespace/                   # namespace/: once per repo, if missing (default-deny per namespace)
  base/
  overlays/{env}/
```

## What to fill in

- **Base** stays environment-free: no namespace (K8S-11), the bare image name `{host}` that the overlay's `images` entry replaces (K8S-04), `replicas: 1`, requests that fit the Host (K8S-30). The template's hardening (K8S-40) and probes on `/alive` and `/health` (OBS-08) stay as they are; the app must serve both.
- **The Host's NetworkPolicy** allows what it needs and nothing else (K8S-40): one ingress rule per caller and one egress rule per dependency (database, broker, other Hosts, the IdP), each with a comment naming it. Ask which Hosts call it and what it calls when the app repo doesn't show it.
- **Each overlay** sets the namespace (`{system}-{env}` unless `project.md` says otherwise), the image by the placeholder digest (the build pipeline replaces it, DLV-03), replicas, the resources patch, and a `configMapGenerator` with `Section__Key` literals; feature flags on in `dev` only (FLG-03, K8S-20). Production-like overlays with more than one replica list the `pdb` component, and `hpa` when the user wants autoscaling.
- **Secrets** are referenced by name in base and provided per overlay through the project's mechanism (K8S-21; default on Azure: Key Vault through the CSI driver). Never a Secret with values.
- **Workload identity** (the Host talks to Azure): the overlay patches the Deployment's pod template (`automountServiceAccountToken: true`, the label `azure.workload.identity/use: "true"`, the annotation `toolkit.k8s/loosen-automount-token: "<reason>"`, K8S-41) and the ServiceAccount (`automountServiceAccountToken: true`, the annotation `azure.workload.identity/client-id`). Ask before loosening anything else.

## Checks

From the repo root, for every overlay of the new Host and of `namespace/`:

```
mkdir -p built
kustomize build {host}/overlays/{env} > built/{host}-{env}.yaml
kube-linter lint --config .kube-linter.yaml built/{host}-{env}.yaml
conftest test --combine --policy policy built/{host}-{env}.yaml
```

and once on the source: `conftest test --combine --namespace layout --policy policy $(git ls-files '*.yaml' '*.yml')` (the new files staged or listed by hand; leave out dot-folders, `policy/` and `built/`). `built/` is scratch output: keep it out of git. No `kubectl`.

## Order of work

1. `.kube-linter.yaml` and `policy/` if the repo lacks them ([config.md](config.md)).
2. `namespace/` if missing, then `{host}/base`, then one overlay per environment, then components.
3. The checks above, all clean.
4. Tell the user what the app must provide (`/alive`, `/health`, port 8080, a non-root image), and that the build pipeline sets the digest (`toolkit:delivery`).
