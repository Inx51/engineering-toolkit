# Build: engineering-toolkit

Building the toolkit from `docs/SPEC.md` (capabilities) and `plugins/toolkit/profiles/default/` (content).

## Source of truth

`docs/SPEC.md` and `plugins/toolkit/profiles/default/` in this repo are canonical from 2026-12-02 on. They were copied from the planning repo (`Desktop/New folder`, `spec/` at commit `d4d2be9`); that copy is frozen. The reasons behind every decision stay in the planning repo's tickets (`.scratch/engineering-toolkit/issues/`), which `Source:` lines point at.

## Build decisions

- Repo: this local repo; the user creates the GitHub repo and pushes when ready (2026-12-02).
- Hook scripts and the Profile loader: **Node.js** (user, 2026-12-02). Every machine running the toolkit needs Node, in WSL too. Tests use the built-in `node --test` runner.
- Tracking: this checklist; one step per session, test-first ([TDD is a Rule](plugins/toolkit/profiles/default/core/testing.md)), committed per step.
- Script-read files are **JSON**, not YAML (user, 2026-12-02): `.toolkit/profiles.json`, `group.json`, `settings.json`, `profile.json`, `hints.json`. Node has no YAML parser and an installed plugin gets no `npm install`. A `$comment` key carries reasons. Keys several stacks contribute to are objects keyed by stack (`never_blocked_globs` became one too, so the Default stacks no longer replace core's array). SPEC 2.1, 2.3, 2.4, 6.2, 6.3 updated.
- Profile loader (step 2, user 2026-12-02): stacks without areas are marked `"areas": false` in `group.json` (go, frontend, kubernetes, bicep) and cached whole as `.toolkit/cache/profile/{stack}.md`, beside the `core/` and `dotnet/` folders. Part headers name the source: `default` → `toolkit@{gitCommitSha}` from `~/.claude/plugins/installed_plugins.json` (`toolkit@local` when absent), `path` → `repo@{HEAD short SHA}`, `git` → `{url}@{fetched SHA}`. A plugin counts as enabled when `enabledPlugins["{plugin}@engineering-toolkit"]` is true in local, then project, then user settings; absent everywhere = disabled. Loader = `plugins/toolkit/hooks/lib/profile-loader.mjs` (`loadProfiles({ cwd, pluginRoot, isPluginEnabled })`), entry `hooks/load-profiles.mjs` never throws (problems become warning lines in the index); git Profiles tested against local bare repos with real `git`. `$comment` keys are dropped from the merged settings; a rerun clears `cache/profile/` first.
- Index size (user 2026-12-03): graded fallback. Titles while the index is under 10,000 chars; over, IDs only per file; still over, the file list. Principles are loaded through the knowledge skills reading cache files, not as generated skills: skills ship with the plugin while Profiles vary per repo, generating them would write into the repo's `.claude/skills/`, and every skill description costs context each turn. SPEC 2.5 updated.
- Cache ignore (user 2026-12-03): the loader writes `.toolkit/cache/.gitignore` containing `*`, so the cache (and that file) never shows in `git status` in repos that never ran init; no repo file is touched. init still commits `.toolkit/.gitignore` (SPEC 3).

## Steps (SPEC section 10)

- [x] 1. Marketplace skeleton (2026-12-02): `marketplace.json`, five plugins (`plugin.json` with `author`, stack plugins `dependencies: ["toolkit"]`), README stubs with the components table, the Default Profile group moved into `plugins/toolkit/profiles/default/` (an installed plugin can't reach files outside its root; SPEC updated). `npm test` runs `tests/marketplace.test.mjs` (13 tests): marketplace lists the plugins, `claude plugin validate --json` reports nothing but the missing `version` (plugins track commits, SPEC 9), Profiles inside `toolkit`, a README per plugin.
- [x] 2. Profile loader (2026-12-03): `hooks/load-profiles.mjs` (`SessionStart`, registered in `hooks/hooks.json`, never fails the session) over `hooks/lib/`: `profile-list.mjs` (resolution; absolute, escaping and dash-led entries rejected with warnings), `git-profiles.mjs` (clone per url#ref, `ls-remote` refetch, offline fallbacks), `profile-cache.mjs`, `settings-merge.mjs`, `profile-index.mjs` (graded fallback), `plugin-state.mjs` (`enabledPlugins`, installed commit). 37 tests across `tests/profile-loader.test.mjs`, `tests/plugin-state.test.mjs`, `tests/load-profiles-hook.test.mjs`; README row added.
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

- Loader follow-ups (step 2, not blocking): `isInside` treats a folder literally named `..foo` as outside (harmless false positive); a fetch failing after `ls-remote` succeeded would end in the entry script's catch-all warning instead of the last-copy fallback; SPEC 11's multi-repo question (how skills map a file to its repo) is still open and belongs to step 5.

- The TDD gate only opens a refactor when `echo tdd:refactor` runs as its own command, not chained with others.

- The user-level TDD gate only exempts test paths written as absolute paths (`/tests/`); write test files with absolute paths or the gate blocks them. Fix in the plugin's gate (step 3).
- `npm test` prints `N passed` / `N failed` via `tests/support/summary-reporter.mjs` so the gate can read `node --test` results; the plugin's gate (step 3) should read `node --test` output itself.
- Not yet tried: adding this repo as a local marketplace and installing (`claude plugin marketplace add <path>`); do it once a plugin has a component to see.

## Resume here

Step 3, process hooks: TDD gate first (port `~/.claude/hooks/tdd_gate.py` and its pipe tests to Node, reading `tdd_gate` from `.toolkit/cache/settings.json`; fix the absolute-path-only test exemption and read `node --test` output itself, see Notes), then acceptance lock, mutation gate, secret scan; then remove the user-level gate. Before that, optionally smoke-test step 2 for real: add this repo as a local marketplace, enable `toolkit`, start a session in some repo and check the injected index (not yet tried; it edits `~/.claude` settings, so ask the user first).
