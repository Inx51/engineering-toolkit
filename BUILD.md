# Build: engineering-toolkit

Building the toolkit from `docs/SPEC.md` (capabilities) and `profiles/default/` (content).

## Source of truth

`docs/SPEC.md` and `profiles/default/` in this repo are canonical from 2026-12-02 on. They were copied from the planning repo (`Desktop/New folder`, `spec/` at commit `d4d2be9`); that copy is frozen. The reasons behind every decision stay in the planning repo's tickets (`.scratch/engineering-toolkit/issues/`), which `Source:` lines point at.

## Build decisions

- Repo: this local repo; the user creates the GitHub repo and pushes when ready (2026-12-02).
- Hook scripts and the Profile loader: **Node.js** (user, 2026-12-02). Every machine running the toolkit needs Node, in WSL too. Tests use the built-in `node --test` runner.
- Tracking: this checklist; one step per session, test-first ([TDD is a Rule](profiles/default/core/testing.md)), committed per step.

## Open questions

- YAML in Node (`profiles.yaml`, `settings.yaml`, `group.yaml`): Node has no built-in YAML parser. Ask at step 2: a vetted package committed with the plugin vs. a small own parser for the subset we use vs. JSON for script-read files.

## Steps (SPEC section 10)

- [ ] 1. Marketplace skeleton: `marketplace.json`, five plugins with `plugin.json` and README stubs; a repo test that checks the structure.
- [ ] 2. Profile loader (SPEC 2.5, 6.1): `profiles.yaml` resolution, git fetch, cache per stack + area, settings merge, index; fixtures for single repo, multi-repo root, overrides, disabled plugin, offline.
- [ ] 3. Process hooks: TDD gate (port `~/.claude/hooks/tdd_gate.py` and its pipe tests), acceptance lock, mutation gate, secret scan; then remove the user-level gate.
- [ ] 4. Core knowledge skills (`modules`, `patterns`, `testing`, `api`, `security`, `delivery`) + hint hooks; eval suites with near-miss negatives.
- [ ] 5. `scan-workspace` + the workspace part of `SessionStart`.
- [ ] 6. Reviewer (`review` + `reviewer`), security section, push reminder.
- [ ] 7. Stack plugins: `dotnet`, then `go`, `frontend`, `kubernetes` + `bicep`: knowledge skill, templates, Opengrep rules (tested), Scaffolder.
- [ ] 8. Tool Catalogue data + `init`.
- [ ] 9. Advisor, `extract-module`.
- [ ] 10. `learn-from-diff`, `create-profile`.
- [ ] 11. Plugin repo CI: README completeness, Check → enforcement-table coverage, evals.

## Resume here

Waiting for Node.js in WSL (user installing). Then step 1, test-first.
