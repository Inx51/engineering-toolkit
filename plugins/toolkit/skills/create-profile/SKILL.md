---
name: create-profile
description: "Creates a shared Profile (personal, team or customer). Use with /toolkit:create-profile."
disable-model-invocation: true
---

# Create a shared Profile

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

A shared Profile holds principles and answers for more than one repo: a person's, a team's or a customer's. It sits between `default` and each repo's project Profile.

`cp` below means `node "${CLAUDE_SKILL_DIR}/create-profile.mjs"`; each command prints JSON.

## 1. Ask first, in one list

Before writing anything, ask:

- **Name**, e.g. `acme` (lower case; the Profile's name in citations).
- **ID prefix**, e.g. `ACME` (upper case; its principles are `ACME-01`…, per stack `ACME-K8S-01` if the user prefers).
- **Location**: a new or existing git repo (a path on this machine, plus its remote URL if it has one), or a folder inside one. A Profile is only shared once it is in a repo others can clone.

## 2. Scaffold

Run `cp create <dir> <name> <PREFIX> --repo <current repo> --dry-run` (`--repo` only when run inside a repo). A prefix in use by the Default Profiles or a Profile the repo lists comes back as `error`: say so and ask for another. Otherwise show the files it would write (`profile.json`, `PROFILE.md`, an empty `settings.json`) and, on a yes, run it without `--dry-run`. If the location is not a git repo yet, offer `git init` there.

## 3. System-wide answers

Run `cp questions <current repo>` for the system-wide convention questions (environments, CI platform, identity provider, registry, cluster, …), with the scan's values as defaults. Ask them as one list; "decide later" leaves a question out (it is asked by the skill that first needs it). Write the answers to a temporary JSON file `{ "<id>": "<answer>" }` and run `cp answers <dir> <file> --dry-run`, show the changes, then without `--dry-run`.

## 4. List it in this repo

Offer to add it to the current repo's Profile list: `cp add <repo> '<entry>' --dry-run`, with entry `{ "git": "<remote url>", "ref": "<tag or branch>" }` for a repo Profile (a tag pins it; the loader follows a branch) or `{ "path": "<relative path>" }` for a folder in this repo. It goes after `default` and before the project Profile. Show the diff, then write it on a yes.

## 5. Commit

Ask, then commit the new Profile in its own repo (`Create the {name} Profile`) and, if changed, `.toolkit/profiles.json` in this repo. Pushing is the user's call. New principles come later through `/toolkit:learn-from-diff`.
