---
name: delivery
description: "Delivery and tooling: CI/CD pipelines, container images, promotion between environments, dependency and supply-chain checks, which lint/scan tools to use and how they are configured. Use when writing or changing a pipeline, Dockerfile, release or rollback, or choosing or configuring a tool."
---

# Delivery

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/delivery.md`, `core/tools.md`, `core/general.md`
- `project.md` (this repo's and its system's answers: CI platform, environments, registry)

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **CI platform and environments** come from `project.md`; when they are not there, ask, and offer to record the answer in the project Profile.
- **Promotion and rollback** are commits to the GitOps state, never a rebuild: name the commit that changes, show it, and wait for confirmation before anything leaves `dev` (DLV-01, DLV-08).
- **Choosing a tool**: pick from the Tool Catalogue in `${CLAUDE_SKILL_DIR}/../../catalogue/`. `cells.json` lists the options per `concern/stack` (e.g. `vulnerabilities/cross-stack`); the first option is the recommended one, each option a list of tools used together. `tools/{id}.json` holds a tool's licence, reason, official link, pinned version, checksums or image digest, CI command and config templates; `rejected.json` says why a tool is not offered. Its configuration is committed; installing it is the user's step (TLS-02), so name it with its reason, link and pinned version, and wait. A tool not in the catalogue must meet the TLS-01 bar: say what you checked.

## Explaining a choice

Cite the principle ID (e.g. `DLV-07`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
