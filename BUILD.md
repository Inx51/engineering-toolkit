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
- [ ] 2. Profile loader (SPEC 2.5, 6.1): `profiles.json` resolution, git fetch, cache per stack + area, settings merge, index; fixtures for single repo, multi-repo root, overrides, disabled plugin, offline.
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

- The TDD gate only opens a refactor when `echo tdd:refactor` runs as its own command, not chained with others.

- The user-level TDD gate only exempts test paths written as absolute paths (`/tests/`); write test files with absolute paths or the gate blocks them. Fix in the plugin's gate (step 3).
- `npm test` prints `N passed` / `N failed` via `tests/support/summary-reporter.mjs` so the gate can read `node --test` results; the plugin's gate (step 3) should read `node --test` output itself.
- Not yet tried: adding this repo as a local marketplace and installing (`claude plugin marketplace add <path>`); do it once a plugin has a component to see.

## Resume here

Step 2, the Profile loader, in progress test-first (`tests/profile-loader.test.mjs`, 28 loader tests). The user approved 20 scenarios (2026-12-02): resolving the list 1–5, concatenation 6–11, settings 12–13, index 14–15, git Profiles 16–19, multi-repo root 20. Done: all 20, plus found on the way: a later Profile's `{stack}.md` for a stack without areas joins `{stack}.md`; a Profile's `learning-log.md` is never cached; a git entry with a missing `ref` is skipped and its half-made clone removed; git urls/refs starting with `-` are rejected (option injection from a committed list), and `clone` gets `--`; `path` entries and a git entry's `path` are confined to their repo/clone (user 2026-12-03); a session in a repo subfolder loads the repo root (`git rev-parse --show-toplevel`); `loadProfiles` returns the text to inject (`## Repo: {name}` per repo at a multi-repo root). Code: `hooks/lib/profile-list.mjs` (resolve entries → Profiles + warnings), `hooks/lib/profile-cache.mjs` (parts → cache files), `hooks/lib/profile-loader.mjs` (composes; writes `index.md`). A path Profile in a repo without commits is headed `repo@uncommitted`. Settings merge lives in `hooks/lib/settings-merge.mjs`, the index in `hooks/lib/profile-index.mjs`. Git Profiles live in `hooks/lib/git-profiles.mjs` (clone dir = sha256 of url#ref; `ls-remote` decides whether the ref moved; a SHA ref never refetches). Next: the remaining step 2 pieces: `toolkit@{gitCommitSha}` in Default headers, the `enabledPlugins` reader, the `SessionStart` entry script + `hooks.json`, and keeping `.toolkit/cache/` out of `git status` in repos that never ran init. Still open from the decisions: `toolkit@{gitCommitSha}` in Default headers (now `toolkit@local`), and the `enabledPlugins` adapter + entry script.
