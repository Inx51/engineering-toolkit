# The infra config

Committed config is the enforcement (TLS-05). The templates are in `${CLAUDE_SKILL_DIR}/templates/`; they go into the root of the IaC repo. "The toolkit's config" means every template for the repo's type; leave one out only when the user narrows the request.

## Kubernetes repo (`templates/kubernetes/`)

| Template | Enforces |
|---|---|
| `.kube-linter.yaml` | kube-linter's defaults plus a dedicated ServiceAccount, isolated pods, probes, least-privilege RBAC (K8S-30, K8S-40, SEC-08); a skipped check needs `ignore-check.kube-linter.io/<check>: "<reason>"` (K8S-41) |
| `policy/workloads.rego` | conftest on each built overlay: images by digest (K8S-04), no Secret with values (K8S-21), seccomp, dropped capabilities, no token mount, a named ServiceAccount, a NetworkPolicy per workload (K8S-40), probe paths (K8S-30); loosening via `toolkit.k8s/loosen-<rule>: "<reason>"` (K8S-41) |
| `policy/layout.rego` | conftest on the source YAML: the Host folder shape (K8S-02), namespaces only in overlays (K8S-11), images only in overlays, by digest (K8S-04) |

The commands are in each file's first comment and in [host.md](host.md). Add `built/` (their scratch output) to `.gitignore`. K8S-50's kubeconform runs in the pipeline on the rendered overlays (`kubeconform -strict -summary rendered/`); every template overlay passes it.

## Bicep repo (`templates/bicep/`)

| Template | Enforces |
|---|---|
| `bicepconfig.json` | the core linter rules as errors: secure parameters (BCP-11), no secrets in outputs, no cloud-specific URLs, no unused or needless code (BCP-41); recent API versions as a warning |
| `ps-rule.yaml` | PSRule for Azure, offline with the standalone Bicep CLI: name formats (BCP-20), required tags (BCP-21), allowed locations, the service rules for identity and network (BCP-30, BCP-31). Its first comment holds the CI command |
| `.ps-rule/private-by-default.Rule.yaml` | `Toolkit.Azure.PrivateByDefault`: every resource with `publicNetworkAccess` has it `Disabled` (BCP-31) |

Fill `ps-rule.yaml` from `project.md`: `{system}`, the environment tokens in the name formats (the template lists `dev|test|prod`), the required tag names, and `{location}` (every allowed region).

## Rules

- **Never overwrite a file that exists.** Compare it with the template and show the user the settings it lacks; add them only after a yes. An existing repo may defer a rule instead (TLS-08): that answer goes into the project Profile with its reason.
- The templates were tested with kustomize 5.8, kube-linter 0.8, conftest 0.71 (OPA 1.21), Bicep CLI 0.49, PSRule 2.9 and PSRule.Rules.Azure 1.47. Pin PSRule below 3.0 in CI: the rules module accepts a 3.0 prerelease otherwise.
- After copying, run the checks on the whole repo. An existing repo may now fail on many rules: list the counts per rule and ask whether to fix, or defer per rule (TLS-08). Don't fix a whole repo unasked.
- A project Profile that retires a principle also removes what enforces it (the kube-linter check, the Rego rule, the linter rule or the PSRule configuration), with the reason as a comment.
- Installing a missing tool needs the user's yes (TLS-02). None of these checks needs a cluster or an Azure sign-in; never run `az`.
