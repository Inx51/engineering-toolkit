# Hooks

The `toolkit` plugin's hooks, registered in [`hooks.json`](hooks.json) (paths use `${CLAUDE_PLUGIN_ROOT}`). Each entry script (`hooks/{name}.mjs`) reads the hook event from stdin and delegates to `hooks/lib/`. A hook that cannot run never fails the tool call: it lets it through with a warning (`systemMessage`), except where a hook is meant to fail closed (the secret scan).

Most hooks read their settings from **`.toolkit/cache/settings.json`**, which the Profile loader builds at session start by merging the listed Profiles' `settings.json` files. No settings cache (the toolkit isn't set up in that repo) or `enabled: false` means the hook does nothing. In a session at a workspace root, every file is judged under **its own repo**: the nearest folder at or above it holding `.toolkit/cache/settings.json`.

| Hook | Event | Runs on | Enforces |
|---|---|---|---|
| [Profile loader](#profile-loader) | `SessionStart` | start, resume, `/clear`, compaction | builds the Profile cache |
| [Skill hints](#skill-hints) | `UserPromptSubmit` | every prompt | names matching skills |
| [TDD gate](#tdd-gate) | `PostToolUse` Bash + `PreToolUse` file writes | test runs; production writes | TST-01, TST-03, TST-04 |
| [Acceptance-test lock](#acceptance-test-lock) | `PreToolUse` Write, Edit, MultiEdit | acceptance test edits while red | TST-02 |
| [Mutation gate](#mutation-gate) | `PreToolUse` Bash | `git commit` | TST-11 |
| [Secret scan](#secret-scan) | `PreToolUse` Bash | `git commit`, `git push` | DLV-09, SEC-07 |
| [Push reminder](#push-reminder) | `PreToolUse` Bash | `git push` | review before push (optional) |
| [Opengrep](#opengrep) | `PostToolUse` Write, Edit, MultiEdit | every file write | the stacks' Opengrep rules |
| [ADR prompt](#adr-prompt) | `PreToolUse` Bash, PowerShell, Write, Edit, MultiEdit | installs, manifest edits, ADR edits | DEC-01, DEC-02 |

## Profile loader

`load-profiles.mjs` over `lib/profile-loader.mjs` (and `profile-list`, `git-profiles`, `profile-cache`, `profile-index`, `settings-merge`, `plugin-state`).

- **Reads** `.toolkit/profiles.json` (none means `default`), the Default group in `profiles/default/`, `path` and `git` Profiles (git Profiles are cloned into the cache and refetched when their ref moves), and which plugins are enabled (stack Profiles of disabled plugins are skipped).
- **Writes** per repo `.toolkit/cache/profile/` (one file per stack and area, `project.md`, `index.md`), `.toolkit/cache/settings.json` (all Profiles' settings merged; `adr_prompt.enabled` is set to false when a Profile retires DEC-01) and `.toolkit/cache/.gitignore`. A Profile's `README.md` is never cached.
- **Injects** each repo's `index.md` (the Profile list and every principle ID per cache file, shortened when large) and the workspace facts. Problems become `Warning:` lines; the session never fails.
- **Example**: a .NET repo listing `default` and a project Profile starts with the Profile list and every principle ID per cache file.

## Skill hints

`skill-hints.mjs`, keywords in [`hints.json`](hints.json).

- **Reads** the prompt and the keywords per skill (whole words, case ignored, a plural `s` allowed); a stack plugin's skills only while that plugin is enabled.
- **Does** add one line of context naming the matching skills; silent without a match.
- **Example**: "Only the owner may call the cancel endpoint" → `toolkit hint: this may need the toolkit:api or toolkit:security skills.`

## TDD gate

`tdd-gate.mjs record` (`PostToolUse` Bash) and `tdd-gate.mjs guard` (`PreToolUse` Write, Edit, MultiEdit, NotebookEdit, Bash), over `lib/tdd-gate.mjs`.

- **Reads** `tdd_gate` in the settings cache: `test_commands`, `production_globs`, `never_blocked_globs` per stack, `refactor_marker`. Test output: the one-line summaries of `dotnet test`, vitest, Playwright, `go test` and `node --test` (colour codes stripped).
- **Writes** the phase (red, green, refactor) to `.toolkit/cache/tdd/{session}.json`.
- **Denies** a production write unless the last test run was red or a refactor is open (`echo tdd:refactor` after green). Tests, generated code, config and non-code files are never blocked. Shell commands are never gated (ad-hoc agent work); a script that ships is gated through Write/Edit when it matches `production_globs`.
- **Example**: no test run yet, `Write src/Orders/Order.cs` → denied; after a failing `dotnet test` the same write passes.

## Acceptance-test lock

`acceptance-lock.mjs` over `lib/acceptance-lock.mjs`.

- **Reads** `acceptance_lock.globs` per stack and the TDD gate's phase for the session.
- **Does** answer "ask" when the last run is red and the file is an acceptance test, so only the user can approve changing the test instead of the code (TST-02).
- **Example**: `dotnet test` red, then `Edit …/Acceptance/PlaceOrderTests.cs` → the user is asked.

## Mutation gate

`mutation-gate.mjs` over `lib/mutation-gate.mjs`; mutation runs are recorded by the TDD gate's `record`.

- **Reads** `mutation_gate`: `threshold`, `commands` and `exclude_globs` per stack; the staged files; the session's phase and last mutation score (Stryker.NET, StrykerJS, Gremlins output).
- **Denies** a `git commit` of staged production files after green with no mutation run, or with a score below the threshold. A run counts until the next red, so a refactor ending green keeps it. A stack without a mutation command passes with a note.
- **Example**: `dotnet test` green, `git commit` → denied: run `dotnet stryker --since --break-at 80`; it scores 85 % → the commit passes.

## Secret scan

`secret-scan.mjs` over `lib/secret-scan.mjs`.

- **Reads** `secret_scan` (`tool`: gitleaks, `fail_closed`) and the repo's `.gitleaks.toml` if present. Commit: `gitleaks git --staged`; push: every commit no remote has yet. Always `--redact`.
- **Denies** with `file:line (rule)` per finding; the secret itself never reaches the output. A missing scanner: "ask" with the catalogue's install hint when `fail_closed`.
- **Example**: a token staged in `src/appsettings.json`, `git commit` → denied: `src/appsettings.json:1 (github-pat)`.

## Push reminder

`push-reminder.mjs` over `lib/push-reminder.mjs`.

- **Reads** `.toolkit/cache/review.json` (the last reviewed commit and the reminder choice from `/toolkit:review`).
- **Does** tell the user how many commits were not reviewed and lets the push through; off or unanswered: silent.
- **Example**: three commits after the last review, `git push` → `Push reminder: 3 commits not reviewed since a1b2c3d (/toolkit:review).`

## Opengrep

`opengrep.mjs` over `lib/opengrep.mjs`.

- **Reads** `opengrep.rules.{stack}`: the committed rule folders (`.toolkit/opengrep/{stack}/`, written by init or a Scaffolder from the stack plugins' templates).
- **Does** block with `file:line rule: message` per finding, so the agent fixes it next. Opengrep missing: one warning per session with the install hint, never blocking (TLS-07).
- **Example**: writing `internal sealed class FakeClock(DateTimeOffset now)` → blocked by `dotnet.no-primary-constructors` (NET-21).

## ADR prompt

`adr-prompt.mjs` over `lib/adr-prompt.mjs` and `lib/adr-packages.mjs`.

- **Reads** `adr_prompt`: `enabled`, `folder`, `not_worthy`, and `manifests` per stack (ecosystem → manifest globs: `image` from core, `nuget` from dotnet, `go`, `npm` from frontend). Install commands: `dotnet add … package`, `dotnet package add`, `npm install|i|add`, `pnpm|yarn|bun add`, `go get`. Manifest edits: package references before vs after. Every manifest in the repo (for bumps and families), the Tool Catalogue defaults, the ADRs in force (working tree included) and this session's skips.
- **Asks** once, naming every new package nothing covers, with context telling the agent to offer the ADR (`toolkit:adr`) once it runs. In a headless run the ask arrives as a denial whose reason tells the agent to write the ADR first and retry.
- **Denies** editing or deleting (Write, Edit, `rm`, `mv`, `git rm`, `sed -i`) an ADR that is on the trunk: ADRs are append-only (DEC-02). An ADR still on a branch can be edited.
- **Silent** for a version bump, a lockfile-only change, a package of a family already in use, a catalogue default, a covered package, a `not_worthy` entry or a session skip.
- **Example**: `npm install left-pad` → asked: "New dependency npm:left-pad has no ADR (DEC-01) …"; `dotnet add package Microsoft.EntityFrameworkCore.Design` beside EF Core → nothing.

## See also

- [toolkit plugin README](../README.md): the components table
- [ADR skill](../skills/adr/README.md), [Testing skill](../skills/testing/README.md), [Review skill](../skills/review/README.md)
