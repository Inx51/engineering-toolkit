---
name: init
description: "Sets a repo up for the toolkit: project Profile, tools, config and build pipeline. Use with /toolkit:init."
disable-model-invocation: true
---

# Init

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

Sets one repo up: the Profile list, the project Profile with this repo's answers, each stack's config, the build pipeline and the tools. It writes config and settings only, never application code. It can be run again: recorded answers are shown, not asked again, and committed files only change after the user has seen the diff and said yes.

The script is `node "${CLAUDE_SKILL_DIR}/init.mjs"`; it prints JSON. The Tool Catalogue is in `${CLAUDE_SKILL_DIR}/../../catalogue/`: `tools/{id}.json`, `cells.json` (options per `concern/stack`, the first recommended), `rejected.json`.

## 1. Find the repo

The repo is the git root holding the cwd. At a workspace root holding several repos, ask which repo; init sets up one repo per run.

## 1b. Existing project: scan it first

When the repo already has application code (a solution or project file, `go.mod`, a frontend `package.json`, manifests, source folders), run `toolkit:scan-workspace` for it before asking anything, even when a scan exists but this repo's HEAD moved since. Do not offer it; call it. It records the repo's shape, Hosts, Modules and conventions under `.toolkit/cache/` (never committed) and may ask where the workspace root is. Use what it found: the shape and stacks feed the list in step 2, and the conventions' *Differs from the Profile* section feeds step 7. A new repo with no code is not scanned; step 8 offers the Advisor instead.

## 2. Ask everything in one list

Run `init.mjs questions <repo>`. It returns the scan `facts` and every question for the repo's roles, each with `status`:

- `found`: the scan can tell (stacks, frontend framework, CI platform from the remote). Show the value; don't ask.
- `answered`: a Profile already holds it. Show the value; don't ask.
- `ask`: show the question with its `default`. A `null` default means there is no good default: say so (e.g. the identity provider). Vendor defaults appear only when the scan found that vendor (`facts.azure`); never add one yourself.

Show **one list** grouped as *Found*, *Already answered* and *To answer*. For `tools.{stack}` lines, name each default tool with its one-line `why` from `tools/{id}.json`, and mention the other options in its cells (`alternative`, `optional`). Opt-in tools (SonarQube) only come in through `security_tools`. The user accepts all or changes lines; "decide later" is allowed for any line and leaves it to the skill that first needs it. Don't ask the lines one by one.

`scope: "system"` answers (environments, CI platform, IdP, …) belong to the whole system. If `.toolkit/profiles.json` lists a shared git Profile the user can commit to, offer to record them there (one commit in that repo); otherwise they go into the project Profile, and say so.

## 3. Write the Profile

Write `{ "profile": { "name", "prefix" }, "answers": { id: value } }` to a temporary file: name = the repo folder's name, prefix = a short upper-case ID prefix (ask only if no obvious one), values as the user confirmed them (found values too), `null` for "decide later". Then:

1. `init.mjs write <repo> <file> --dry-run`: show each `create`, and each `update` with its `diff`.
2. After a yes, `init.mjs write <repo> <file>`.

This writes `.toolkit/profiles.json` (`default` + the project Profile), `.toolkit/.gitignore` (`cache/`), and `.toolkit/profile/` (`profile.json`; `settings.json` `answers` for scripts; the same answers as prose in `PROFILE.md`, between `init:answers` markers, so prose of its own stays untouched). The hook settings come from the Default Profiles; write a `settings.json` key only for a deferral (step 7).

**ADRs for non-default tools** (DEC-01): list every tool chosen that is not its cell's `default` (`alternative`, `optional`, or a tool from `rejected.json`) and ask once: write all / pick / skip. Each ADR goes through `toolkit:adr`, with the cell's `default` among its alternatives, pre-filled from its catalogue entry; for a rejected tool the Decision answers the catalogue's reason. Defaults get no ADR, and enforce-or-defer choices (step 7) get none either: the project Profile records them.

## 4. Config per stack

For each stack, use its Scaffolder for **the config only** (`toolkit-dotnet:scaffold`, `toolkit-go:scaffold`, `toolkit-frontend:scaffold`, `toolkit-infra:scaffold`). It copies the templates of the chosen tools and the Opengrep rules into `.toolkit/opengrep/{stack}/`, and never overwrites a file without showing what it lacks. If a stack's plugin is not enabled, name the plugin to enable and go on with the rest.

## 5. Build pipeline

Unless `ci_platform` was left for later, run `init.mjs pipeline <repo> --dry-run`, show the file (or its diff), and after a yes run it without `--dry-run`. The pipeline builds, tests, scans for secrets, audits dependencies, checks OpenAPI drift and breaking changes, and builds and scans images when there is a `Dockerfile`; each release binary is installed from its pinned asset and checked against its sha256. Deploy stages come later, when infrastructure is scaffolded. A `{ "error" }` answer names what is missing.

## 6. Tools on this machine

For each chosen tool with a command (`ci` or `hook` in its entry), check whether it is on the PATH. For each missing one show its name, `why`, `link`, pinned `version`, and how to install it from the entry (`install.kind`: a release asset with its sha256 for the user's platform, `npm`/NuGet/PSGallery package at that version, `go install …@version`, or bundled). **Install nothing without the user's consent** (TLS-02); vetting a tool is the user's call. Opted-in third-party security tools (`security_tools`) are wired to the agent where possible (e.g. the SonarQube MCP server from `tools/sonarqube-mcp.json`, read-only tools only), after a yes.

## 7. Existing code: enforce or defer

When the repo already has code, run each chosen tool that is installed once (its `ci` command; the stack build for analyzers) and show the violations per rule (TLS-08):

- Zero violations: the rule stays an error.
- Otherwise ask per rule: **enforce now** (fixed test-first in their own commits) or **defer** (an override with the reason in the project Profile, e.g. `Overrides STR-01: deferred, 40 CA1502 violations in Billing (init 2026-12-13)`; the tool config lowered or excluded with a comment naming the principle ID).

Start from the repo's `conventions/{repo}.md` *Differs from the Profile* section: each departure is a candidate to enforce or defer, with its principle ID. Then report what the stack's code baseline lacks (for .NET: `ServiceDefaults`, the fallback authorization policy, HSTS, rate limiting, architecture tests; the stack skill lists its own). Per item the user picks **scaffold now** (the Scaffolder, test-first), **defer** (recorded with a reason in the project Profile; the Reviewer stays silent) or **handle it myself** (noted; the Reviewer keeps flagging it until it is there).

## 8. Commit and hand over

Show `git status` and the proposed message; commit the setup after a yes, apart from any enforce-now fixes. On a repo with no application code yet, offer the Advisor to choose the system's shape.

## Explaining a choice

Cite the principle ID (e.g. `TLS-01`, `DLV-05`) and the Profile its part came from. When an answer and a Profile disagree, or it is unclear which applies, ask before writing.
