# Build: engineering-toolkit

Building the toolkit from `docs/SPEC.md` (capabilities) and `plugins/toolkit/profiles/default/` (content).

## Source of truth

`docs/SPEC.md` and `plugins/toolkit/profiles/default/` in this repo are canonical from 2026-12-02 on. They were copied from the planning repo (`Desktop/New folder`, `spec/` at commit `d4d2be9`); that copy is frozen. The reasons behind every decision stay in the planning repo's tickets (`.scratch/engineering-toolkit/issues/`), which `Source:` lines point at.

## Build decisions

- Repo: this local repo; the user creates the GitHub repo and pushes when ready (2026-12-02).
- Hook scripts and the Profile loader: **Node.js** (user, 2026-12-02). Every machine running the toolkit needs Node, in WSL too. Tests use the built-in `node --test` runner.
- Tracking: this checklist; one step per session, test-first ([TDD is a Rule](plugins/toolkit/profiles/default/core/testing.md)), committed per step.

## Open questions

- YAML in Node (`profiles.yaml`, `settings.yaml`, `group.yaml`): Node has no built-in YAML parser. Ask at step 2: a vetted package committed with the plugin vs. a small own parser for the subset we use vs. JSON for script-read files.

## Steps (SPEC section 10)

- [x] 1. Marketplace skeleton (2026-12-02): `marketplace.json`, five plugins (`plugin.json` with `author`, stack plugins `dependencies: ["toolkit"]`), README stubs with the components table, the Default Profile group moved into `plugins/toolkit/profiles/default/` (an installed plugin can't reach files outside its root; SPEC updated). `npm test` runs `tests/marketplace.test.mjs` (13 tests): marketplace lists the plugins, `claude plugin validate --json` reports nothing but the missing `version` (plugins track commits, SPEC 9), Profiles inside `toolkit`, a README per plugin.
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

## Notes for later steps

- The user-level TDD gate only exempts test paths written as absolute paths (`/tests/`); write test files with absolute paths or the gate blocks them. Fix in the plugin's gate (step 3).
- `npm test` prints `N passed` / `N failed` via `tests/support/summary-reporter.mjs` so the gate can read `node --test` results; the plugin's gate (step 3) should read `node --test` output itself.
- Not yet tried: adding this repo as a local marketplace and installing (`claude plugin marketplace add <path>`); do it once a plugin has a component to see.

## Resume here

Step 2, the Profile loader. First ask the open YAML question above, then test-first from SPEC 2.5 and 6.1.
