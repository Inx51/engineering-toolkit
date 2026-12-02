# Delivery: CI/CD and supply chain (`DLV`)

The CI platform (Azure DevOps Pipelines or GitHub Actions), registry, cluster access and build agents are project or system Profile answers, asked by `/toolkit:init` (CI platform defaults to the git remote; agents to hosted). Both platforms get the same pipeline shape.

## Flow

### DLV-01 Trunk-based, push to dev, confirm the rest
Tier: Default
Commit and push to `main`; no pull requests by default. Every push builds and deploys to dev automatically; every other environment waits for the user to confirm the actual changes (the platform's environment approval). Unfinished work ships behind a flag (FLG-01).
Why: small, continuous changes with a human gate where it matters.
Check: pipeline config; Reviewer flags a non-dev environment deployed without confirmation.
Source: 21

### DLV-02 GitOps light
Tier: Default
One build pipeline per app repo; IaC pipelines (Kubernetes manifests, Bicep) in their own repos. The build pipeline writes the new image digest into the IaC repo's dev overlay (commit message with the app commit SHA; rebase-and-retry on concurrent pushes; write access only to that repo); that commit triggers the IaC pipeline. Git always holds what's deployed.
Why: deployments are commits: reviewable, auditable and revertible, and a GitOps controller can take over later.
Check: pipeline config.
Source: 21

### DLV-03 Images by digest
Tier: Rule
Overlays reference images by digest, never by tag alone.
Why: a tag can move; a digest is exactly what was tested.
Check: conftest policy; Reviewer flags `latest` or tag-only images.
Source: 21

### DLV-04 Pipeline YAML per repo
Tier: Default
Pipeline YAML lives in each repo; shared templates only at about three repeats (MOD-17).
Why: a repo's pipeline is readable on its own until duplication proves a template.
Check: Reviewer.
Source: 21, 30 Q1

## Build pipeline (every push)

### DLV-05 Build pipeline steps
Tier: Default
In order, any failure stopping the run before dev is updated: secret scan first; locked restore; build with warnings as errors; unit, architecture and acceptance tests (containers); mutation testing on changed files (TST-11); dependency audit (SEC-11); runtime-dependency licence check (DLV-11); OpenAPI drift (the committed document must match the regenerated one) and breaking-change check against the previous commit's document (e.g. oasdiff) unless it is a new version; image build, scan, push; provenance + SBOMs (DLV-12). Coverage is reported, not gated.
Why: everything that can be checked deterministically is checked before anything deploys.
Check: pipeline config (written by `/toolkit:init`).
Source: 21, 25, 32, 34

### DLV-06 Images
Tier: Default
Images are built with Docker or Podman from a Dockerfile per Host: multi-stage, minimal non-root runtime, base image by project type (e.g. .NET → chiseled ASP.NET, Go → distroless static nonroot, Node → distroless/slim; other types proposed and asked), base pinned by digest, a `.dockerignore`. Tagged with the git commit, never `latest`; pushed to the project's registry; scanned with a catalogue scanner (e.g. Grype; Trivy only pinned), failing on high/critical.
Why: small, reproducible, scanned images.
Check: pipeline config; Reviewer.
Source: 21, 25, 26, 32

## Promotion and rollback

### DLV-07 Build once, promote by commit, roll back by revert
Tier: Default
The same digest moves through all environments, never rebuilt. Promotion is a commit copying the digest into the next overlay; the IaC pipeline shows the changes and waits for confirmation. Rollback = revert the IaC commit through the same pipeline; no manual cluster changes.
Why: what reaches prod is exactly what ran in dev and test.
Check: Reviewer flags an image rebuilt per environment.
Source: 21

## IaC pipelines

### DLV-08 Validate, show, confirm, apply
Tier: Default
Kubernetes: build and schema-validate every overlay (e.g. kubeconform); dev → server-side apply + wait for rollout; other environments → diff shown, confirmation, apply. Bicep: lint/build; dev → what-if then deploy; other environments → what-if shown, confirmation, deploy; secure parameters from the platform's secret store.
Why: every change to a shared environment is seen before it lands.
Check: pipeline config.
Source: 21

## Access and secrets

### DLV-09 Secrets are found by scanners, not the Reviewer
Tier: Rule
Secret detection is the scanner's job: gitleaks in a hook on `git commit`/`git push` (fails closed when missing) and in CI as the backstop; an optional git `pre-push` hook is offered, never installed unasked. The Reviewer never checks for secrets.
Why: a model is not trusted to find secrets reliably; a scanner is.
Check: secret-scan hook; CI step.
Source: 21, 25

### DLV-10 Federated credentials only
Tier: Rule
Pipelines reach Azure through workload identity federation (OIDC), never client secrets, with a least-privilege role per pipeline and environment. Cluster access prefers short-lived, federated credentials over a stored kubeconfig, limited to the system's namespaces per environment (*Default*). Self-hosted agents inside the network when resources have public access disabled (*Default*).
Why: nothing long-lived to steal.
Check: Reviewer; PSRule.
Source: 21

## Supply chain

### DLV-11 Runtime-dependency licence allow-list
Tier: Default
CI checks runtime-dependency licences against an allow-list: MIT, Apache-2.0, BSD-2-Clause, BSD-3-Clause, MPL-2.0 (tool per stack, e.g. go-licenses).
Why: a copyleft or commercial runtime dependency is a business risk found at the commit that adds it.
Check: CI step.
Source: 32

### DLV-12 Provenance and SBOMs
Tier: Default
The pipeline publishes build provenance attestation plus code and image SBOMs (e.g. Syft) as build artifacts.
Why: what's running can be traced to its source and contents.
Check: CI step.
Source: 32

### DLV-13 Dependency updates
Tier: Default
Dependency updates are proposed by a bot (Renovate on both platforms).
Why: small regular updates beat rare big ones.
Check: committed Renovate config.
Source: 26

## Database migrations

### DLV-14 Migrations at application startup
Tier: Default
Schema migrations run at application startup (a startup service applying each Module's migrations), relying on the migration tool's lock when several replicas start. No separate migration pipeline step.
Why: the application owns its schema; deploys stay one step.
Check: Reviewer.
Source: 21 (amended by 11), 32
