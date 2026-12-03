# toolkit

Language-neutral core: Profiles and their loader, knowledge skills, advisor, reviewer, workflow commands and process hooks.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Profile loader (`hooks/load-profiles.mjs`) | `SessionStart` hook | Every session start, resume, `/clear` and compaction | `.toolkit/profiles.json` (none → `default`); the Default group in `profiles/default/`; `path` and `git` Profiles; `enabledPlugins` in local, project and user settings; the installed commit from `~/.claude/plugins/installed_plugins.json` | Per repo: `.toolkit/cache/profile/` (one file per stack and area, `project.md`, `index.md`), `.toolkit/cache/settings.json`, `.toolkit/cache/profiles/{hash}/` (git clones), `.toolkit/cache/.gitignore`. Injects each repo's `index.md`; problems become `Warning:` lines, never a failed session | A .NET repo listing `default` and its project Profile: the session starts with the Profile list and every principle ID per cache file |
| TDD gate (`hooks/tdd-gate.mjs`) | `PostToolUse` Bash (`record`) + `PreToolUse` Write, Edit, MultiEdit, NotebookEdit, Bash (`guard`) | Every Bash command (record); every file write and Bash command (guard) | `tdd_gate` in `.toolkit/cache/settings.json`: `enabled`, `refactor_marker`, `test_commands`, `production_globs`, `never_blocked_globs` per stack. Test output: one-line red/green summaries (`dotnet test`, vitest, Playwright, `go test`, `node --test`). Bash: only real write targets (`>`, `>>`, `tee`, `sed -i`, `cp`/`mv`/`install`); paths in shell variables count as production code; `git` commands are skipped | `.toolkit/cache/tdd/{session}.json` (phase: red, green or refactor). Denies production writes unless the last run was red or a refactor is open (`echo tdd:refactor` after green); tells the agent each recorded phase. No settings cache, or `enabled: false`: does nothing. A gate that cannot run lets the call through with a warning | No test run yet, `Write src/Orders/Order.cs` → denied; `dotnet test` fails → the same write passes |
| Acceptance-test lock (`hooks/acceptance-lock.mjs`) | `PreToolUse` Write, Edit, MultiEdit | Every file write | `acceptance_lock` in `.toolkit/cache/settings.json`: `enabled`, `globs` per stack; the TDD gate's state for the session | Nothing. Returns "ask" when the gate's last run is red and the file matches an acceptance glob, so only the user approves (TST-02). No settings cache, or `enabled: false`: does nothing; a lock that cannot run lets the call through with a warning | `dotnet test` red, then `Edit src/Orders.Tests/Acceptance/PlaceOrderTests.cs` → the user is asked |
