---
name: scan-workspace
description: Scans the repos in this workspace and records systems, repo roles, shapes, Hosts, Modules and each repo's observed conventions. Use when a question needs workspace facts (which repos, systems, Hosts or Modules exist, what a repo is, which repo builds or deploys what; load it before exploring the code), those facts are missing or stale, the user asks to scan or rescan, or a new repo was cloned.
---

# Scan workspace

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

Workspace memory lives in `{root}/.toolkit/cache/`: `workspace.md`, `systems/{system}.md`, `conventions/{repo}.md` and `scan.json`. It is a gitignored cache of **scan facts only**; per-project answers belong in Profiles.

## Find the root

Run `node "${CLAUDE_SKILL_DIR}/scan.mjs" root "<cwd>"`. It prints `{"root": …}`, or `{"ask": parent}` when the cwd is a single repo with no workspace cache above it: then ask the user whether that parent folder is the workspace root, or whether this repo alone is.

## When to scan

- The user asked (`/toolkit:scan-workspace`, "scan", "rescan", "I cloned …"): full scan of every repo under the root.
- Another task needs workspace facts and `workspace.md` does not exist: **offer** the scan and wait. Never create the cache silently.
- The session start named repos "changed since the last scan" and the task needs facts about one of them: rescan only those repos.

## Scan

1. Run `node "${CLAUDE_SKILL_DIR}/scan.mjs" "<root>"`. It writes `scan.json`: each repo's roles (from marker files), HEAD and the date. Take the roles as given.
2. Per repo, read its `CLAUDE.md`, `README`, solution/module layout, Host projects, pipeline YAML and deployment overlays. Find:
   - the **system** it belongs to (repos that deploy or build one product together; ask when it is unclear),
   - for app repos, the **shape** (MOD-01's four shapes), the **Hosts** and the **Modules**,
   - the environment names its pipelines or overlays use,
   - for app and frontend repos, the **conventions** the code shows (step 5).
3. Write `workspace.md`, keeping these headings so the session start can shorten it:

   ```
   # Workspace

   ## Systems

   - {system}: {repo}, {repo}

   ## Repos

   - {repo}: {roles}; system {system}; scan {date} {short SHA}
   ```

4. Write `systems/{system}.md` per system: shape, Hosts, Modules (with the repo each lives in) and environments. Mark each entry `scan {date} {short SHA}`.
5. Write `conventions/{repo}.md` per app or frontend repo: how this codebase actually does things, read from the code (a handful of representative files per topic, not every file). Keep the facts short, each with a file path as evidence, and the whole file under about 80 lines:

   ```
   # {repo} conventions
   scan {date} {short SHA}

   ## Layout
   - where slices, endpoints, repositories, tests and config live; naming and namespace/package pattern (e.g. `Features/{Slice}/…`, `{Prefix}.Features.{Slice}`) — `src/Orders/Features/CancelOrder`
   ## How things are done
   - one line per topic that exists here: endpoint style, error handling, validation, data access, mapping, configuration, messaging, auth, logging, flags, test style and naming
   ## Differs from the Profile
   - a pattern that departs from a principle, with its ID (e.g. NET-03: slices at the project root); whether an ADR or Overrides line covers it
   ## Not found
   - topics the Profile covers that the code does not show yet
   ```

   Record what the code does, not what it should do; the Profile says that. A departure is a fact to report, never a fix to make during the scan. Leave a topic out rather than guess it.
6. On a rescan, change only what the repo now shows, and rewrite `conventions/{repo}.md` only for repos whose HEAD moved since the scan. Tell the user in one line what changed.

## Rules

- Conventions are read on demand, not injected at session start: a skill about to write code in a repo reads `conventions/{repo}.md` first, when it exists, and follows it where the Profile leaves a choice. Where it differs from the Profile, the Profile and the project's ADRs win for new code; say so instead of copying the departure.
- The repo wins over memory: when code and a recorded fact disagree, update the fact; never act on memory against the code.
- Never record secret values, connection strings or tokens: only the mechanism and resource names.
- Never write a repo's `CLAUDE.md`, Claude Code's auto memory, or any committed file.
