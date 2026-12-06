---
name: scan-workspace
description: Scans the repos in this workspace and records systems, repo roles, shapes, Hosts and Modules. Use when a question needs workspace facts (which repos, systems, Hosts or Modules exist, what a repo is, which repo builds or deploys what; load it before exploring the code), those facts are missing or stale, the user asks to scan or rescan, or a new repo was cloned.
---

# Scan workspace

Workspace memory lives in `{root}/.toolkit/cache/`: `workspace.md`, `systems/{system}.md` and `scan.json`. It is a gitignored cache of **scan facts only**; per-project answers belong in Profiles.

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
   - the environment names its pipelines or overlays use.
3. Write `workspace.md`, keeping these headings so the session start can shorten it:

   ```
   # Workspace

   ## Systems

   - {system}: {repo}, {repo}

   ## Repos

   - {repo}: {roles}; system {system}; scan {date} {short SHA}
   ```

4. Write `systems/{system}.md` per system: shape, Hosts, Modules (with the repo each lives in) and environments. Mark each entry `scan {date} {short SHA}`.
5. On a rescan, change only what the repo now shows and tell the user in one line what changed.

## Rules

- The repo wins over memory: when code and a recorded fact disagree, update the fact; never act on memory against the code.
- Never record secret values, connection strings or tokens: only the mechanism and resource names.
- Never write a repo's `CLAUDE.md`, Claude Code's auto memory, or any committed file.
