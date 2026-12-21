---
name: scaffold
description: "Creates infrastructure building blocks: a Kubernetes Host folder (Kustomize base, components, one overlay per environment) or a namespace folder; a Bicep resource group, resource manifest (with its private endpoint, diagnostics and role assignments) or a full copy for a new environment; and the config (bicepconfig.json, ps-rule.yaml and its rules, .kube-linter.yaml, conftest policies). Use when asked to create, add or set up a Kubernetes Host, overlay or environment, an Azure resource, resource group or environment in Bicep, or the toolkit's infra lint and policy config. Not for changing or explaining existing manifests (the kubernetes and bicep skills)."
---

# Infra Scaffolder

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

## 1. Read first

From the Profile cache of the repo you scaffold in (`.toolkit/cache/profile/` at its root):

- `kubernetes.md` for a Kubernetes repo, `bicep.md` for a Bicep repo (every principle in it)
- `core/delivery.md` (DLV-02, DLV-03, DLV-08), `core/security.md` (SEC-07, SEC-08), `core/observability.md` (OBS-02, OBS-08)
- `project.md` (earlier answers: environments, environment → subscription mapping, tags, naming, secret mechanism, registry, cluster type)

No cache, or no `kubernetes.md` / `bicep.md` in it: tell the user that a new session with `toolkit-infra` enabled builds it, and stop. Each file holds every listed Profile's part; the later part wins, so a project Profile may change or retire what the recipes below assume. Follow the Profile, not the recipe, where they differ.

## 2. Work out what to create

| Asked for | Recipe |
|---|---|
| a Kubernetes Host folder, or the namespace folder | [references/host.md](references/host.md) |
| a new environment (Kubernetes overlays or a Bicep copy) | [references/environment.md](references/environment.md) |
| an Azure resource or resource group in Bicep | [references/bicep-resource.md](references/bicep-resource.md) |
| the config only (also `/toolkit:init`) | [references/config.md](references/config.md) |

- **One repo per IaC type** (K8S-01): Kubernetes manifests and Bicep live in their own repos, apart from app code. Scaffold into the repo the request is about; a request that spans both (e.g. "deploy the payments API with a Key Vault") gets one plan per repo. Never create or rename a repo; the user does.
- **An existing repo keeps its layout, names and tags** (MOD-04): look at its Host folders, overlays, subscription and resource-group folders before planning, and match them.
- **Environments come from `project.md`** (K8S-10, BCP-10); never invent one. **Missing answers** (environments, the subscription per environment, tag values, the registry, the component name, which Hosts call a new Host): ask once, all together. Record each new answer in the project Profile (section 5).
- **Names over Azure limits** (storage: no hyphens, 24 characters; Key Vault: 24 characters): propose a shortened name and ask; never a silent `uniqueString` (BCP-20).

## 3. Show the plan, wait for a yes

List every folder and file you will create or change, the names you will use, the values that differ per environment, and the checks you will run. Nothing is written until the user says yes.

A plan holding an ADR-worthy choice (DEC-01) hands that choice to `toolkit:adr` first: a package, image, external service or approach the user asked for beyond the recipe, or a shape against the MOD-02 signal. What the recipe itself adds, and catalogue `default`s, never need one.

## 4. Build it, checked offline

There is no unit test for a manifest: the linters and policies are its tests, and they run offline only.

- Config first ([references/config.md](references/config.md)) when the repo lacks it, so every manifest after it is checked.
- Then the manifests, from the templates in `${CLAUDE_SKILL_DIR}/templates/` with every `{placeholder}` filled. Write them by hand from the template (K8S-05, BCP-02); never generate them from Aspire, `az` exports or Azure Verified Modules.
- Run the recipe's checks and fix every finding before calling it done. A finding is fixed in the manifest; loosening a K8S-40, BCP-30 or BCP-31 default needs the reason written next to it and the user's yes (K8S-41).
- **Never deploy.** No `kubectl apply` or `kubectl` against a cluster; **no `az` of any kind (`az deployment`, `what-if`, `az bicep`, `az login`) or anything else that reaches an Azure subscription without the user's explicit permission for that run.** Deployment is the IaC pipeline's (DLV-08); the pipeline steps are `toolkit:delivery`'s.

## 5. Record new answers

Answers the Profile didn't hold go into the project Profile, so nobody is asked twice: add a line under `## Answers` in `.toolkit/profile/PROFILE.md` (e.g. `- Environments: dev, test, prod (scaffold, 2026-12-12)`). No project Profile yet: create `.toolkit/profile/profile.json` (`{ "name": "<repo>", "prefix": "<SHORT>" }`) and `PROFILE.md`, and add `{ "path": ".toolkit/profile" }` after `"default"` in `.toolkit/profiles.json` (create it as `{ "profiles": ["default", { "path": ".toolkit/profile" }] }`). Tell the user a new session loads it.

## Explaining a choice

Cite the principle ID (e.g. `K8S-40`, `BCP-31`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask before acting.
