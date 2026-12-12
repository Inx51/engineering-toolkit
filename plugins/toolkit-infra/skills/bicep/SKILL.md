---
name: bicep
description: "Azure infrastructure in Bicep: folders named like the portal (subscription / resource group / resource manifest.bicep), hand-written resources without AVM, a full copy per environment, parameters only for secrets, CAF naming and tags, managed identity, private endpoints, bicepconfig.json linter rules and PSRule for Azure. Use when writing or changing .bicep files, bicepconfig.json or ps-rule.yaml, or when a request names Bicep, an Azure resource or a resource group. Not for Kubernetes manifests (the kubernetes skill), pipelines (delivery), or language-neutral design questions (what a Module is, whether to split one)."
---

# Bicep

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `bicep.md`: every BCP principle, whatever the task touches (the Bicep Profile has no area files).
- The `core/` file a BCP principle cites, when the task needs the reason behind it: `core/security.md` for identity and secrets, `core/delivery.md` for the pipeline and federated credentials, `core/observability.md` for monitoring resources.
- `project.md` (this repo's and its system's answers: environments and their subscriptions, tag convention, naming convention, deployment stacks).

`bicep.md` holds every listed Profile's part, in reading order; on the same topic the later part wins, so a project Profile can retire or change a BCP principle. No cache folder, or no `bicep.md` in it, means the loader has not run with `toolkit-infra` enabled in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **Check offline only**: `bicep lint <file>` and `bicep build <file>` (the standalone Bicep CLI) and PSRule for Azure as `ps-rule.yaml` configures it, which expands Bicep locally. **Never run `az` (any subcommand: `az deployment`, `what-if`, `az bicep`, `az login`), `New-AzResourceGroupDeployment` or anything else that reaches an Azure subscription without the user's explicit permission for that run**: it costs money and changes real resources. Deployment is the IaC pipeline's (DLV-08). If a check seems to need Azure, stop and ask.
- **A new resource group, resource manifest or environment copy** is the `toolkit-infra:scaffold` skill's job; use it rather than creating the folders by hand.
- **Look before adding**: match the repo's existing subscription and resource-group folders, names and tags. Values go straight into the manifest; a parameter only for a secret, `@secure()` with no default (BCP-11).
- **Names that break Azure limits** (storage: no hyphens, 24 characters; Key Vault: 24 characters): propose a shortened name and ask; no silent `uniqueString` (BCP-20).
- **Linter or PSRule findings** name a rule; the principle it enforces is in the Profile's `Check:` lines. Fix the manifest; loosening identity or network defaults needs the reason written next to it and the user's yes (BCP-30, BCP-31).

## Explaining a choice

Cite the principle ID (e.g. `BCP-30`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
