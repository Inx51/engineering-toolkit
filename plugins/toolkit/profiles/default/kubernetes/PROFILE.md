# Profile: kubernetes

Kubernetes manifests with Kustomize, deployed by the IaC pipeline (DLV-02, DLV-08). Argo CD and cluster platform add-ons (ingress, cert-manager, operators) are out of scope. Per-project answers (environments, secret mechanism, cluster type + auth, agents) come from the project or system Profile, asked by `/toolkit:init`. Read after `core`.

## Repos and layout

### K8S-01 Own repo per system
Tier: Default
Kubernetes manifests live in their own per-system repo, separate from app code and from Bicep (one repo per IaC type). The user creates and names repos; the toolkit finds each repo's role by scanning and never renames repos.
Why: deployments are versioned on their own (GitOps light, DLV-02).
Check: Reviewer.
Source: 06

### K8S-02 One folder per Host
Tier: Default
`<host>/{base,components,overlays/<env>}`, one folder per Host, never per Module. `base/`: Deployment, Service, ServiceAccount, ConfigMap references. `components/`: opt-in pieces such as HPA and PodDisruptionBudget. `overlays/<env>/`: replicas, resources, namespace, config, secrets, image.
Why: a Host is the deployable unit.
Check: conftest (Rego layout policy).
Source: 06

### K8S-03 Patches and Helm
Tier: Default
Overlays use strategic-merge patches (JSON 6902 only when unavoidable). Helm only for third-party charts.
Why: readable overlays.
Check: Reviewer.
Source: 06

### K8S-04 Images only in the overlay, by digest
Tier: Rule
The image lives only in the overlay's `images:` entry, always by digest (DLV-03); the build pipeline sets it (`kustomize edit set image …@sha256:…`).
Why: what runs is exactly what was built.
Check: conftest policy; Reviewer.
Source: 06, 21

### K8S-05 Hand-written manifests
Tier: Default
Manifests are hand-written (with or without an LLM's help), never generated from Aspire or another tool.
Why: clear intent; generated manifests hide decisions.
Check: Reviewer.
Source: 06

## Environments

### K8S-10 Environments per project
Tier: Default
Environment names and count are a project or system Profile answer (default `local` (Aspire, no overlay) / `dev` / `test` / `prod`). Clusters and namespaces combine freely.
Why: projects differ; the layout follows them.
Check: —
Source: 06 (amended by 34)

### K8S-11 Namespaces only in overlays
Tier: Rule
`base/` never sets a namespace. Overlays set it (*Default* `{system}-{env}`).
Why: the same base deploys to any namespace.
Check: conftest policy.
Source: 06

## Config and secrets

### K8S-20 Config per overlay
Tier: Default
`appsettings.json` (or the app's equivalent) holds non-sensitive, environment-agnostic settings; each overlay has its own ConfigMap(s) via `configMapGenerator`, as `Section__Key` environment variables. Feature flags are on in the dev overlay only (FLG-03).
Why: environment differences are visible in one place.
Check: Reviewer.
Source: 06, 33

### K8S-21 Secrets referenced, never committed
Tier: Rule
`base/` references Secrets by name only; each overlay provides them through the project's mechanism (default on Azure: Key Vault through the CSI driver; e.g. Sealed Secrets elsewhere). No plain Secret with real values is ever committed.
Why: secrets stay out of git.
Check: gitleaks; conftest; Reviewer.
Source: 06

## Base Deployment

### K8S-30 Probes, resources, replicas
Tier: Default
Liveness on `/alive`, readiness on `/health` (OBS-08); resource requests in `base/`, tuned per overlay; `replicas: 1` in base, raised by overlays; HPA/PDB via components.
Why: sane defaults, tuned per environment.
Check: kube-linter; conftest (probe paths); Reviewer.
Source: 06

## Zero trust

### K8S-40 Hardened pods
Tier: Default
Every Host: `runAsNonRoot`, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, all capabilities dropped, `seccompProfile: RuntimeDefault`; `automountServiceAccountToken: false` unless the Host needs the API or workload identity; one dedicated ServiceAccount per Host; a default-deny NetworkPolicy per namespace plus explicit allows for what each Host talks to.
Why: zero trust: least privilege at the pod level.
Check: kube-linter + conftest.
Source: 06

### K8S-41 Loosening needs a written reason
Tier: Rule
Loosening any K8S-40 setting requires an explicit patch with a comment stating the reason (for kube-linter, the reason is the ignore annotation's value). The user has the final say.
Why: exceptions are deliberate and reviewable.
Check: kube-linter ignore annotations and conftest `toolkit.k8s/loosen-<rule>` annotations, both with a non-empty reason; Reviewer flags loosening without a reason.
Source: 06, 26

## Tools

### K8S-50 Validation tools
Tier: Default
`kustomize build` + kubeconform for every overlay; kube-linter; conftest with our Rego policies (layout, namespaces, digests, secrets).
Why: the pipeline and hooks catch mistakes before the cluster does.
Check: committed policy files; CI (DLV-08).
Source: 21, 26
