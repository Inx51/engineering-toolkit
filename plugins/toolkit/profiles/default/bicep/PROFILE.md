# Profile: bicep

Azure infrastructure in Bicep, deployed by the IaC pipeline (DLV-08). Per-project answers (environments, environment → subscription mapping, tags, stacks) come from the project or system Profile, asked by `/toolkit:init`. Read after `core`.

## Layout

### BCP-01 Folders read like the portal
Tier: Default
Every folder is named exactly like its Azure resource:

```
<bicep repo>/
  {subscription}/
    manifest.bicep                       # targetScope = 'subscription'
    {system}-{env}-rg/
      manifest.bicep                     # one module call per resource
      {system}-{env}-{component}-{abbr}/
        manifest.bicep                   # the resource + its satellites
```

The subscription manifest creates the resource groups (with tags) and genuinely subscription-wide items only (budgets, subscription-level role assignments); it doesn't call RG manifests. Each RG manifest is deployed on its own (`az deployment group`) and calls one module per resource.
Why: anyone who knows the portal can find any resource in the repo.
Check: Reviewer.
Source: 07

### BCP-02 Hand-written resources, no AVM
Tier: Default
A resource manifest is hand-written (no Azure Verified Modules) and holds the resource plus everything that exists only for it: private endpoint + DNS zone group, diagnostic settings, role assignments granted on it.
Why: clear intent over anything else.
Check: Reviewer.
Source: 07

### BCP-03 Wiring
Tier: Default
Module outputs within an RG manifest; `existing` lookups by name across RGs.
Why: no cross-RG output plumbing.
Check: Reviewer.
Source: 07

## Environments and parameters

### BCP-10 A full copy per environment
Tier: Default
A full copy of the folder tree per environment; no parameters for environment differences. A new environment is copied from an existing one, and the toolkit asks what differs. How environments map to subscriptions is a Profile answer (default: one subscription per environment).
Why: duplication accepted for clarity (as MOD-16); a diff shows what differs.
Check: Reviewer.
Source: 07 (amended by 34)

### BCP-11 Parameters only for secrets
Tier: Rule
Values go directly in the manifest; variables only for reuse within one manifest. Parameters only for sensitive values: always `@secure()`, no default, never a value in the repo; the pipeline supplies them from the secret store (DLV-08).
Why: the manifest states the truth; secrets never touch git.
Check: Bicep linter (`secure-secrets-in-params`, `secure-parameter-default` as errors); Reviewer.
Source: 07, 26

## Naming and tags

### BCP-20 Naming
Tier: Default
Subscription: its name. RG: `{system}-{env}-rg`. Resource: `{system}-{env}-{component}-{abbr}` (CAF abbreviations). One environment token per environment; no region unless multi-region. A customer convention found by scanning or asking wins. When a name breaks Azure limits (e.g. storage: no hyphens, 24 chars; Key Vault: 24 chars; global uniqueness), propose a shortened variant (strip hyphens, shorten the component first) and ask; no silent `uniqueString` suffix.
Why: names are readable and predictable.
Check: PSRule naming rules (`AZURE_RESOURCE_GROUP_NAME_FORMAT`, `AZURE_STORAGE_ACCOUNT_NAME_FORMAT` in `ps-rule.yaml`); Reviewer.
Source: 07

### BCP-21 Tags
Tier: Default
The tag convention is a Profile answer (default e.g. `system`, `environment`, `owner`); tag values are asked when manifests are generated.
Why: cost and ownership reporting differ per customer.
Check: PSRule (`Azure.Resource.RequiredTags`, tags listed in `ps-rule.yaml`); Reviewer.
Source: 07, 34

## Identity and network

### BCP-30 Zero-trust identity
Tier: Rule
Managed identity everywhere (workload identity for AKS pods); local and key auth disabled (`disableLocalAuth`, no key-based connection strings); Key Vault on RBAC, not access policies; least-privilege role assignments scoped to the resource, not the RG. Loosening needs a written reason next to it.
Why: nothing to steal (SEC-07, SEC-08).
Check: PSRule for Azure (e.g. `Azure.KeyVault.RBAC`, `Azure.Storage.LocalAuth`); Reviewer.
Source: 07

### BCP-31 Private by default
Tier: Default
`publicNetworkAccess: Disabled` + private endpoints with private DNS zones by default in every environment; opting out (some projects can't use private endpoints) is explicit, with the reason written next to it.
Why: the network surface is opt-in.
Check: PSRule (service firewall rules and the toolkit's `Toolkit.Azure.PrivateByDefault`; an opt-out is a `suppression` entry in `ps-rule.yaml` with the reason as a comment); Reviewer.
Source: 07

### BCP-32 Observability resources
Tier: Default
Environments on Azure Monitor get one workspace-based Application Insights + Log Analytics per system per environment.
Why: implements OBS-02.
Check: Reviewer.
Source: 19

## Deployment and quality

### BCP-40 Deployment stacks are opt-in
Tier: Preference
Deployment stacks are asked when a project's manifests are first set up: recommended for new projects, never forced on existing ones.
Why: they help clean-up but change how deletes behave.
Check: —
Source: 07

### BCP-41 Linting
Tier: Default
`bicepconfig.json` in every Bicep repo with core linter rules as errors (e.g. `secure-secrets-in-params`, `secure-parameter-default`, `no-hardcoded-env-urls`, `outputs-should-not-contain-secrets`); latest GA API versions, no preview without a stated reason; PSRule for Azure in CI (Checkov optional).
Why: mistakes fail the build, not the deployment.
Check: committed `bicepconfig.json` and PSRule config; CI fails on every failing PSRule rule, whatever its level.
Source: 07, 26
