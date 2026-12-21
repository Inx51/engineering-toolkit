# Engineering toolkit: build spec

The build-ready spec for the `engineering-toolkit` Claude Code marketplace. It has two parts:

- **This file**: the capabilities: packaging, every skill, agent, slash command and hook, how Profiles work, the Tool Catalogue and the enforcement table, install, build order and what to verify while building.
- **`plugins/toolkit/profiles/default/`**: the content: the Default Profile group (`core`, `dotnet`, `go`, `frontend`, `kubernetes`, `bicep`). It ships inside the `toolkit` plugin because an installed plugin is copied on its own and can't reach files outside its root.

From assembly on (2026-12-02) this spec is canonical. The tickets in `.scratch/engineering-toolkit/issues/` are frozen history: they keep the reasons, grilling logs and research links, and `Source:` lines point back at them. Later work edits this spec and records its why in its own ticket.

Tiers, used throughout: **Rule** (always; the Reviewer flags every violation), **Default** (unless a stated reason), **Preference** (taste; never blocking).

## Contents

1. [Packaging](#1-packaging)
2. [How Profiles work](#2-how-profiles-work)
3. [Workspace memory and `.toolkit/`](#3-workspace-memory-and-toolkit)
4. [Catalogue](#4-catalogue)
5. [Skills and the agent](#5-skills-and-the-agent)
6. [Hooks](#6-hooks)
7. [Tool Catalogue](#7-tool-catalogue)
8. [Enforcement table](#8-enforcement-table)
9. [Install](#9-install)
10. [Build order](#10-build-order)
11. [Verify when building](#11-verify-when-building)

---

## 1. Packaging

Source: 01, 13, 29, 30 Q8.

**Marketplace** `engineering-toolkit`: one git repo with `.claude-plugin/marketplace.json` hosting five plugins under `plugins/`. Names are fixed: renaming a plugin breaks every install (01).

| Plugin | Holds | Depends on | Default Profile(s) it enables |
|---|---|---|---|
| `toolkit` | Language-neutral skills, the Reviewer, workflow commands, all hooks, the Profile loader, the Tool Catalogue | — | `core` |
| `toolkit-dotnet` | `dotnet` knowledge, .NET Scaffolder, `/extract-module`, config templates | `toolkit` | `dotnet` |
| `toolkit-go` | `go` knowledge, Go Scaffolder, config templates | `toolkit` | `go` |
| `toolkit-frontend` | `frontend` knowledge, frontend Scaffolder, config templates | `toolkit` | `frontend` |
| `toolkit-infra` | `kubernetes` and `bicep` knowledge, infra Scaffolder, config templates | `toolkit` | `kubernetes`, `bicep` |

Another stack later = another `toolkit-{stack}` plugin plus a stack Profile in the Default group.

**Repo layout**

```
engineering-toolkit/
  .claude-plugin/marketplace.json
  plugins/
    toolkit/
      .claude-plugin/plugin.json
      README.md                # every component: purpose, how it starts, inputs, writes, example (Rule, 13)
      skills/{name}/SKILL.md   # short; details in skills/{name}/references/
      agents/reviewer.md
      hooks/hooks.json         # uses ${CLAUDE_PLUGIN_ROOT}
      scripts/                 # hook scripts and the Profile loader
      catalogue/               # the Tool Catalogue (section 7), data only
      profiles/default/        # the Default Profile group (toolkit only)
      evals/                   # claude plugin eval suites, one per skill/agent
    toolkit-dotnet/ toolkit-go/ toolkit-frontend/ toolkit-infra/
      (same shape; each adds templates/ next to its scaffold skill)
```

**Packaging rules**
- Principles live only in Profiles; plugins hold capabilities and how-to knowledge (how to scaffold, how to run a tool). *Rule* (29)
- A plugin's own `CLAUDE.md` is not loaded: anything always-on is a skill description or a hook (01).
- Every skill has a short `SKILL.md` with details in `references/` (progressive disclosure). *Default* (13)
- Descriptions follow "<what>. Use when <the user's words, file types, tools>" and are eval-tested with `claude plugin eval`, near-miss negatives included. *Rule* (13)
- Each plugin ships a `README.md` listing every skill, agent, slash command and hook with purpose, how it starts (automatic / slash / hook), inputs, what it writes and an example; section 4 is the same catalogue. *Rule* (13)
- The plugins never contain binaries, in any form; nothing is downloaded without the user's consent. *Rule* (25, TLS-02)
- No tooling is built per stack (no own analyzer, linter plugin): only off-the-shelf tools, Opengrep YAML rules and own hook scripts. *Rule* (25, TLS-03)
- Advisor and Scaffolders are skills because they must wait for the user mid-run; only the Reviewer is an agent. *Default* (13)

---

## 2. How Profiles work

Source: 29, 30 Q2, Q3, Q7, Q9, Q12.

A **Profile** is a folder of prose instructions for the model, plus an optional `settings.json` for the hook scripts. Plugins hold capabilities; Profiles hold content: principles and a project's conventions (environments, naming, tags, CI platform, tool choices).

### 2.1 Which Profiles apply

Each repo commits an ordered list in `.toolkit/profiles.json`:

```json
{
  "$comment": "Read top to bottom; on the same topic the later one wins.",
  "profiles": [
    "default",
    { "git": "https://dev.azure.com/acme/platform/_git/profiles", "ref": "v3", "path": "acme" },
    { "path": ".toolkit/profile" }
  ]
}
```

`default` is the Default group from the toolkit; a `git` entry is a shared system Profile (`ref`: optional tag/branch/SHA, `path`: optional folder inside that repo); a `path` entry is relative to the repo root (here the project Profile).

- `default` first. `default` is a **Profile group**: `core`, `dotnet`, `go`, `frontend`, `kubernetes`, `bicep` in that fixed order (`plugins/toolkit/profiles/default/group.json`); a stack Profile whose plugin is disabled is skipped. Single stack Profiles may be listed instead (`default/dotnet`).
- Entries are a git URL (optional `ref`, `path`) or a relative path; never an absolute path. *Rule*
- A repo without a list gets `default` only.
- A system's shared Profile (system-wide answers: environments, CI platform, IdP, …) lives in one place and is referenced by URL; repo-only answers go into the project Profile `.toolkit/profile/` (34).

### 2.2 Reading order and overrides

- Profiles are read in list order. **On the same topic, the Profile read last wins, whatever the tier** (a *Rule* included).
- Principles keep a heading ID (`### NET-04 Title`), never reused. A later Profile names what it changes: `Overrides NET-04: …` or `Retires NET-04: <reason>`. A new principle in a non-default Profile uses that Profile's prefix (e.g. `ACME-K8S-01`).
- **When it is unclear which instruction applies, the agent asks the user** before acting.
- The Reviewer cites principle ID and the Profile it came from.

### 2.3 Prose or `settings.json`

| Put it in… | When | Example |
|---|---|---|
| **Prose** (`*.md`) | The model reads it: principles, conventions, answers to per-project questions | "Overrides DLV-04: this system deploys to `dev` and `prod` only." |
| **`settings.json`** | A script reads it: hook on/off, thresholds, commands, globs | `"mutation_gate": { "threshold": 70 }` |

If both the model and a hook need a fact, the prose says what and why, and `settings.json` holds the value the script uses; a change touches both in one commit.

`settings.json` merges **per key** in list order (objects merge, scalars and arrays are replaced by the later value). Keys that several stacks contribute to are objects keyed by stack (`test_commands.dotnet`, `never_blocked_globs.core`), so a stack adds its entry and a later Profile can replace one stack's array. Script-read files are JSON (build decision 2026-12-02: Node has no YAML parser and an installed plugin gets no `npm install`); a `$comment` key, ignored by every script, carries the reason a comment would. Keys are documented in section 6. Example, a spike repo turning the gates off:

```json
{
  "$comment": "Spike repo, see PROFILE.md: Overrides TST-03.",
  "tdd_gate": { "enabled": false },
  "mutation_gate": { "enabled": false }
}
```

### 2.4 Profile folder shape

- A **stack Profile** (the Default ones) is a folder named after its stack; each `*.md` is an area (`core/api.md`, `dotnet/web.md`); `PROFILE.md` holds stack-wide prose.
- Any other Profile (shared, project) is laid out as `{stack}/{area}.md` or `{stack}.md` (stack-wide), plus `PROFILE.md` for prose without a stack, `profile.json` (`name`, `prefix`) and an optional `settings.json` and `learning-log.md`.

```
.toolkit/profile/
  profile.json          # { "name": "mailer", "prefix": "MLR" }
  PROFILE.md            # prose without a stack (environments, CI platform, …)
  dotnet/web.md         # "Overrides NET-62: …"
  kubernetes.md
  settings.json
```

### 2.5 The loader and the cache

The Profile loader (a `SessionStart` hook script, section 6.1) resolves the list per repo, fetches git Profiles into the cache, and **concatenates; it never interprets content**:

- `.toolkit/cache/profile/{stack}/{area}.md`: that area's file from every listed Profile, in list order, each part headed `<!-- Profile: {name} ({source}@{sha}) -->`. Stacks without areas (`go`, `frontend`, `kubernetes`, `bicep`) are concatenated whole, `PROFILE.md` included, into one file `{stack}.md` (30 Q12).
- `.toolkit/cache/profile/{stack}/general.md`: each Profile's `PROFILE.md` / `{stack}.md` for that stack.
- `.toolkit/cache/profile/project.md`: prose without a stack (shared and project `PROFILE.md`).
- `.toolkit/cache/settings.json`: the merged settings.
- `.toolkit/cache/profile/index.md`: the Profile list plus every principle's ID and title, per file; this is what `SessionStart` injects. It is a table of contents only: principles reach the model through the knowledge skills, which read the cache files. Over 10,000 chars it drops the titles (one line per file: `core/api.md: API-01, API-02, …`); still over, only the file list (build decision 2026-12-03: all six Default stacks with titles are ~10.9k).

Knowledge skills tell the model which cache files to read before acting (section 5); the Reviewer reads the files of the areas it reviews.

### 2.6 Multi-repo root

At a folder holding several repos, every file is handled under **its own repo's** Profiles: the loader builds one cache per repo (`{repo}/.toolkit/cache/`), the index names each repo's list, and skills resolve a file's repo from its path. A change spanning repos is judged per file. *(Wiring: verify when building, section 11.)*

Hooks (build decision 2026-12-06): a file's repo is the nearest folder at or above it holding `.toolkit/cache/settings.json` (the loader writes one only at repo roots); its settings and TDD state apply. A test run (`PostToolUse`, whose `cwd` is the shell's directory after the command, checked in a real session) belongs to the repo holding that cwd; a commit or push (`PreToolUse`, before the command's own `cd`) to the repo of a leading `cd <dir> &&`, else of the cwd. Skills resolve a file's repo from its path the same way.

### 2.7 Editing Profiles

- `/toolkit:create-profile` creates shared Profiles; `/toolkit:init` creates a repo's project Profile (section 5).
- `/toolkit:learn-from-diff` edits Profiles: it asks which Profile a change goes into (proposing the most specific one in the list unless the change generalises), commits there, and never edits a Profile it can't commit to.
- Skills that hit a missing per-project answer ask that one question, record it in the project Profile (or the shared Profile when system-wide), and commit it with their work (34).

### 2.8 ADRs

Source: ADR map (planning repo `.scratch/adr/`, tickets 01–08, 2026-12-13..15).

An **ADR** records one decision for one project: the context, what was chosen over which alternatives, and why. A principle holds across repos; an ADR binds only the repo it lives in. The toolkit ships the skill (5.16), the hook (6.9), the format and the `DEC` principles (`core/decisions.md`), never ADRs of its own.

- **ADR-worthy**: hard to reverse, surprising without context, a real trade-off, and its reasons not already recorded. A new dependency is presumed ADR-worthy. *Already recorded* means only a principle in the Effective Profile naming it, a Tool Catalogue `default`, or an in-force ADR covering the package or its family.
- **Prompts**: a new runtime, dev, test or build dependency; a new base image family; a new external service or SaaS API; an `alternative`, `optional` or `rejected` catalogue tool (a `rejected` one shows the catalogue's reason for the ADR to answer); an `Overrides` or `Retires`; new infrastructure (broker or transport, database, cache); a new architectural approach (event sourcing, sagas, a new system shape against the MOD-02 signal, an extraction under MOD-05); removing or replacing something an ADR covers.
- **Never prompts**: version bumps of any size; transitive or lockfile-only changes; a package from a family already in use (family rules, 6.9); IaC modules; pipeline actions and tasks; Scaffolder-added packages and catalogue `default`s; what a principle prescribes (a new Module, Feature Slice, endpoint, Consumer); a shape that follows the MOD-02 signal. Who chose the package (the user or Claude) makes no difference.
- **ADR first**: before installing a dependency or introducing a pattern, Claude raises the ADR in chat, like test-first: the decision, two to four options each with pros and cons, a recommendation, then the choices *write*, *skip once*, *not ADR-worthy here* (reason required) or *turn ADRs off*. The hook (6.9) is the safety net for installs nothing covers yet. One ADR per decision; its `covers` lists all the decision's packages.
- **Skips**: *skip once* lasts the session (`.toolkit/cache/adr/{session}.json`) and the Reviewer still flags it; *not ADR-worthy here* is an `adr_prompt.not_worthy` entry (`covers` + `reason`) in the project Profile's `settings.json`; *turn off* is `Retires DEC-01: <reason>` in the project Profile, which turns off both the hook (the loader sets `adr_prompt.enabled: false`) and the Reviewer's check.
- **Principles and ADRs**: the `Overrides` or `Retires` line in the project Profile is what takes effect; the ADR records why and enforces nothing. The line cites its ADR for readers (`Overrides NET-62: … (ADR-0007)`) and is updated when a later ADR supersedes that one. When the same decision is in ADRs of three repos of the workspace, the ADR skill offers to propose it as a principle through `/toolkit:learn-from-diff`; never automatically.
- **Headless** (`-p`, evals, CI): nobody can be asked, so Claude decides, writes the ADR itself with the agent (`claude` or the subagent's name) in `authors`, says so in the Context, and lists the ADRs it wrote in its final answer. Merging is the human review.

**Home and naming**: `docs/adr/` by default, created with the first ADR; a project Profile can name another folder (`adr_prompt.folder`). One flat folder per repo. Files `NNNN-kebab-slug.md`, four digits, next = highest + 1; a number clash between branches renumbers the unmerged one. A decision spanning several repos of one system lives in the system's IaC or platform repo, else in the repo hosting the shared thing; the other repos count as covered through its `covers`. A decision meant to hold across systems becomes a Profile principle, not an ADR.

**Format** (adapted from github/awesome-copilot's `create-architectural-decision-record`):

```md
---
date: 2026-12-15
authors: [<the people who decided, by name or role; the agent in a headless run>]
tags: [<free-form kebab-case; reuse the repo's existing tags first>]
supersedes: [ADR-0003]          # whole ADRs only; omitted when none
covers: [nuget:Npgsql*]         # required for a dependency, image or service ADR; omitted for a pattern-only one
---
# ADR-0007: <title>

## Context
## Decision                      (the chosen option and why it beat the others)
## Consequences
### Positive
### Negative
## Alternatives Considered
### <Alternative>                (at least one: pros, cons, why it was rejected)
## Implementation Notes          (optional, left out when empty)
## References                    (optional: related ADRs, links)
```

Plain bullets, no item codes. No `title`, `status` or `superseded_by`: the log is **append-only**. An ADR is never edited or deleted, not even its status; merging accepts it, and it stays in force until a later ADR lists it in `supersedes`. The superseded one stays as history. There's no hand-kept index: the skill and the Reviewer work out the current set by reading forward. `covers` entries are `<ecosystem>:<id>`, a trailing `*` for a family (`nuget:Npgsql*`, `npm:@tanstack/*`, `image:mcr.microsoft.com/dotnet/aspnet`, `service:<name>`).

**`core/decisions.md`** (prefix `DEC`; wording written at build): DEC-01 ADR-worthy decisions get an ADR (*Default*); DEC-02 ADRs are append-only, superseded never edited (*Rule*); DEC-03 every ADR follows the format above (*Default*); DEC-04 an `Overrides` or `Retires` cites its ADR, and an ADR overriding a principle has its Profile line (*Default*); DEC-05 removing what an ADR covers supersedes it (*Default*).

---

## 3. Workspace memory and `.toolkit/`

Source: 15, 22, 29, 30 Q2, Q3.

`.toolkit/` holds two kinds of thing: **committed** Profile config, and a **gitignored cache** of everything generated or personal.

```
{repo}/.toolkit/
  profiles.json           # committed: the ordered Profile list
  profile/                # committed: the project Profile
  opengrep/{stack}/       # committed: Opengrep rules written by init
  .gitignore              # committed, contains: cache/
  cache/                  # never committed; disposable and regenerable
    profile/…  settings.json         # loader output (2.5)
    profiles/{hash}/                 # fetched git Profiles
    tdd/{session}.json               # TDD gate state
    review.json                      # last reviewed SHA, push-reminder flag
{workspace root}/.toolkit/cache/
  workspace.md            # index: systems; repos → system + roles; last scan
  systems/{system}.md     # one system: shape, Hosts, Modules, scan facts
  conventions/{repo}.md   # one app or frontend repo: observed layout and patterns, departures from the Profile
  scan.json               # per repo: roles, HEAD, scan date (the scan script; read by SessionStart)
```

- `.toolkit/.gitignore` lives inside the toolkit's own folder, so the toolkit never edits the repo's `.gitignore`. *Rule* (15, 30 Q3)
- The loader also writes `.toolkit/cache/.gitignore` containing `*`, so the cache stays out of `git status` in repos that never ran `init` (build decision 2026-12-03).
- **Workspace root** = the nearest folder at or above the cwd with `.toolkit/cache/workspace.md`; else the cwd when it holds 2+ repos; else ask whether the parent is the root. *Default*
- `workspace.md` and system files hold **scan facts only** (shape, Hosts, Modules, roles, environment names found); per-project answers live in Profiles (30 Q2). Every entry is marked `scan` (date + SHA). *Rule*
- Never store secret values, connection strings or tokens; only mechanism and resource names. *Rule*
- The toolkit never writes a repo's `CLAUDE.md` or Claude Code's auto memory; it reads `CLAUDE.md` as scan input. *Rule*
- The repo wins over scan facts (memory updated, change mentioned in one line); memory never overrides code. *Rule*
- Roles come from marker files, as a set per repo: `*.sln(x)`/`*.csproj`/`go.mod` → app, `package.json` with a frontend framework → frontend, `kustomization.yaml` → kubernetes, `*.bicep` → bicep, pipeline YAML → ci.
- First run: a skill needing workspace facts with no workspace cache offers the scan; it never creates the folder silently. *Rule*
- Freshness: the `SessionStart` hook compares HEAD SHAs with `scan.json`; a changed repo is rescanned the first time a skill needs facts about it; full rescan on request; no time-based expiry.

---

## 4. Catalogue

The same table ships in the plugins' READMEs (13, *Rule*). "Auto" = model-invoked from the description (plus `paths` where given).

| Plugin | Component | Kind | Starts | Purpose |
|---|---|---|---|---|
| `toolkit` | `modules` | knowledge skill | auto | System shapes, Modules, Contracts, messaging between Modules (MOD, MSG) |
| `toolkit` | `patterns` | knowledge skill | auto | Data access, domain, errors, config, mapping; size, complexity, construction (PAT, STR) |
| `toolkit` | `testing` | knowledge skill | auto | Double-loop TDD, layout, fakes, mutation testing (TST) |
| `toolkit` | `api` | knowledge skill | auto | HTTP API design, errors, versioning, HAL; feature flags (API, FLG) |
| `toolkit` | `security` | knowledge skill | auto | Identity, authorization, secrets, hardening; logs, traces, metrics (SEC, OBS) |
| `toolkit` | `delivery` | knowledge skill | auto | CI/CD, images, promotion, supply chain; tool choice and enforcement (DLV, TLS) |
| `toolkit` | `scan-workspace` | knowledge + workflow skill | auto (offered) or `/toolkit:scan-workspace` | Writes the workspace cache; the only writer |
| `toolkit` | `advisor` | skill | auto | States the shape + signal and waits; hands over to a Scaffolder |
| `toolkit` | `review` | workflow skill | `/toolkit:review [path\|ref]` | Starts the `reviewer` agent, offers to fix picked findings |
| `toolkit` | `reviewer` | agent | via `review` or delegation | Fresh-context, read-only review by tier, with a security section |
| `toolkit` | `learn-from-diff` | workflow skill | `/toolkit:learn-from-diff [ref\|range]` | Turns a diff into Profile changes, asking why per theme |
| `toolkit` | `create-profile` | workflow skill | `/toolkit:create-profile` | Creates a shared Profile |
| `toolkit` | `init` | workflow skill | `/toolkit:init` | Sets a repo up: project Profile, tools, config, build pipeline |
| `toolkit` | `adr` | skill | auto or `/toolkit:adr` | Raises, writes and lists ADRs; records skips (2.8) |
| `toolkit` | Tool Catalogue | reference data | read by `init`, `delivery`, Scaffolders | Vetted tools per concern x stack (section 7) |
| `toolkit` | Profile loader + workspace | `SessionStart` hook | every session | Builds the cache, injects the Profile index + workspace index |
| `toolkit` | Skill hints | `UserPromptSubmit` hook | every prompt | Names the matching skill on keywords (each plugin has its own) |
| `toolkit` | TDD gate | `PostToolUse` + `PreToolUse` hooks | test runs / writes | No production change without a red test first |
| `toolkit` | Acceptance-test lock | `PreToolUse` hook | writes while red | Edits to acceptance tests return "ask" |
| `toolkit` | Mutation gate | `PreToolUse` hook | `git commit` | No commit after green without a mutation run |
| `toolkit` | Secret scan | `PreToolUse` hook | `git commit`, `git push` | gitleaks on staged changes / outgoing commits; fails closed |
| `toolkit` | Opengrep | `PostToolUse` hook | writes | Own rules on the changed file |
| `toolkit` | Push reminder | `PreToolUse` hook | `git push` | Opt-in, non-blocking "N commits not reviewed" |
| `toolkit` | ADR prompt | `PreToolUse` hook | installs, manifest edits, ADR edits | Asks before an uncovered new dependency; keeps ADRs append-only |
| `toolkit-dotnet` | `dotnet` | knowledge skill | auto, `paths` | .NET how (NET) |
| `toolkit-dotnet` | `scaffold` | skill | auto | New system per shape, Module, slice, Consumer, tests, config |
| `toolkit-dotnet` | `extract-module` | workflow skill | `/toolkit-dotnet:extract-module` | Extraction checklist, confirmed before acting |
| `toolkit-dotnet` | Skill hints | `UserPromptSubmit` hook | every prompt | .NET keywords |
| `toolkit-go` | `go` | knowledge skill | auto, `paths` | Go how (GO) |
| `toolkit-go` | `scaffold` | skill | auto | New service, Module, handler, tests, config |
| `toolkit-go` | Skill hints | `UserPromptSubmit` hook | every prompt | Go keywords |
| `toolkit-frontend` | `frontend` | knowledge skill | auto, `paths` | Frontend how (FE) |
| `toolkit-frontend` | `scaffold` | skill | auto | Frontend Host, feature folder, page object, config |
| `toolkit-frontend` | Skill hints | `UserPromptSubmit` hook | every prompt | Frontend keywords |
| `toolkit-infra` | `kubernetes` | knowledge skill | auto, `paths` | Kustomize layout and pod defaults (K8S) |
| `toolkit-infra` | `bicep` | knowledge skill | auto, `paths` | Bicep layout and Azure defaults (BCP) |
| `toolkit-infra` | `scaffold` | skill | auto | Kustomize Host folder, Bicep component, policy config |
| `toolkit-infra` | Skill hints | `UserPromptSubmit` hook | every prompt | Infra keywords |

---

## 5. Skills and the agent

Every component below lists: **Description** (draft frontmatter `description`; final wording comes from the eval loop), **Trigger**, **Reads** (cache files from 2.5; every component also reads `project.md` and, when it needs system facts, `workspace.md` + the system file), **Inputs**, **Writes**, **Behaviour**, **Evals** (`+` must trigger / pass, `−` near-miss that must not).

Knowledge skills share one body shape: (1) "Before acting, read {files}"; (2) how-to knowledge that is not a principle (where things go, which command scaffolds what); (3) "Cite principle IDs when explaining a choice; when two instructions conflict, ask." Principles are never copied into a skill.

### 5.1 `toolkit:modules`

- **Description**: "Module boundaries and system shape: Modules, Contracts, public APIs, events and commands between Modules, extraction. Use when adding or splitting a Module, deciding where a feature lives, wiring communication between Modules, or asked whether something should be a microservice."
- **Trigger**: auto. **Reads**: `core/modules.md`, `core/messaging.md`, `core/general.md`.
- **Inputs**: the request; workspace shape. **Writes**: nothing.
- **Evals**: + "Add a Billing module that reacts when an order is placed." + "Should Catalog call Ordering directly?" + "Is it time to split Ordering into its own service?" − "Rename this variable in OrderService." − "Write a Bicep file for a storage account."

### 5.2 `toolkit:patterns`

- **Description**: "Code-level design: repositories, specifications, error results vs exceptions, options/config, mapping, dependencies, method and class size, complexity, construction. Use when writing or restructuring domain or application code, choosing how to model an error, or a method feels too big."
- **Trigger**: auto. **Reads**: `core/patterns.md`, `core/structure.md`, `core/general.md`.
- **Evals**: + "This handler is getting long, how should I split it?" + "How should GetOrder report not found?" + "Add a repository method for open orders by customer." − "Set up the CI pipeline." − "What's our Kustomize overlay layout?"

### 5.3 `toolkit:testing`

- **Description**: "Test-first development: acceptance (BDD) tests, unit tests, fakes, test layout, mutation testing. Use when asked to implement, build or fix anything (load it before exploring the code), writing or naming tests, a test is red, or mutation results come back."
- **Trigger**: auto. **Reads**: `core/testing.md`, `core/general.md`.
- **Behaviour**: lists the scenarios and lets the user edit them before the first test (TST-03); works with the TDD gate (6.3).
- **Evals**: + "Implement cancel order." + "Stryker says 3 mutants survived in OrderPricing." + "How do I fake the clock in this test?" − "Explain what this LINQ query does." − "Rename the `Orders` table."

### 5.4 `toolkit:api`

- **Description**: "HTTP API design: endpoints, routes, status codes and problem details, versioning, OpenAPI, HAL links, pagination; feature flags. Use when adding or changing an endpoint or request/response model, returning an error from an API, or putting a change behind a flag."
- **Trigger**: auto. **Reads**: `core/api.md`, `core/flags.md`, `core/general.md`.
- **Evals**: + "Add an endpoint to cancel an order." + "What status code when the order is already shipped?" + "Hide the new checkout behind a feature flag." − "Add a column to the orders table." − "Why is my pod crash-looping?"

### 5.5 `toolkit:security`

- **Description**: "Security and observability: authentication, authorization and permissions, secrets, hardening; logging, tracing, metrics and health. Use when deciding who may do what (an endpoint or message needs access rules), handling identity or secrets, adding logs or traces, or anything with PII."
- **Trigger**: auto. **Reads**: `core/security.md`, `core/observability.md`, `core/general.md`.
- **Evals**: + "Only the order's owner may cancel it." + "Add logging to the payment consumer." + "Where does the DB password go?" − "Make the button blue." − "Add pagination to the products list."

### 5.6 `toolkit:delivery`

- **Description**: "Delivery and tooling: CI/CD pipelines, container images, promotion between environments, dependency and supply-chain checks, which lint/scan tools to use and how they are configured. Use when writing or changing a pipeline, Dockerfile, release or rollback, or choosing or configuring a tool."
- **Trigger**: auto. **Reads**: `core/delivery.md`, `core/tools.md`, `core/general.md`; the Tool Catalogue.
- **Evals**: + "Add a build pipeline for this repo." + "Promote the current dev build to test." + "Which tool should check our Kubernetes manifests?" − "Add a unit test for the price calculator." − "What's an aggregate?"

### 5.7 `toolkit:scan-workspace`

- **Description**: "Scans the repos in this workspace and records systems, repo roles, shapes, Hosts and Modules. Use when a question needs workspace facts (which repos, systems, Hosts or Modules exist, what a repo is, which repo builds or deploys what; load it before exploring the code), those facts are missing or stale, the user asks to scan or rescan, or a new repo was cloned."
- **Trigger**: auto (another skill offers it when no workspace cache exists, 15 Q13) or `/toolkit:scan-workspace` (full rescan).
- **Reads**: repo files, repo `CLAUDE.md`. **Writes**: `{root}/.toolkit/cache/workspace.md`, `systems/{system}.md`, `conventions/{repo}.md`, `scan.json` (section 3). Never anything committed.
- **Split** (build decision 2026-12-06): a script (`scan.mjs`) finds the root and writes `scan.json` (roles from marker files, HEAD, date), the facts a script finds for certain; the skill reads the repos for systems, shape, Hosts and Modules and writes the markdown. `workspace.md` keeps a `## Systems` heading, which `SessionStart` injects alone when the file is over its limit.
- **Evals**: + "/toolkit:scan-workspace" + "I just cloned the billing repo, what is it?" + (no workspace cache) "Which repos deploy the Ordering API?" → offers the scan − "Search the code for OrderPlaced." − "Scan this image for vulnerabilities."

### 5.8 `toolkit:advisor`

- **Description**: "Architecture advisor: picks the system shape (small workload, single-project service, modular monolith, microservices by extraction) and where new capabilities go, then waits for confirmation. Use when starting a new system or service, adding a new business capability, or asking how to structure something."
- **Trigger**: auto; offered by `init` at the end on an empty repo.
- **Reads**: `core/modules.md`, `core/general.md`, `project.md`, the enabled stack's `general.md` for concrete names; workspace facts. With no stack plugin enabled it stays language-neutral and says so (13 Q17).
- **Writes**: nothing itself; with a yes it records gap answers in the project Profile (one answer at a time) and hands over to the stack's `scaffold`.
- **Behaviour**: states shape + the signal that chose it and waits (MOD-01); existing codebases keep their shape (one suggestion when a second capability grows). A shape the user picks against the MOD-02 signal, or an extraction (MOD-05), hands over to `adr` (an ADR plus `Overrides` for the former); a shape that follows the signal gets no ADR (2.8).
- **Evals**: + "I want to build a small service that sends emails." + "Start a new webshop system with catalog, ordering and payment." + "Where should loyalty points go?" − "Fix the null reference in OrderService." − "/toolkit:review"

### 5.9 `toolkit:review` and the `reviewer` agent

**`review`** (slash only, `disable-model-invocation: true`)
- **Description**: "Reviews changes against the repo's Profiles. Use with /toolkit:review [path|ref]."
- **Target**: on `main`: unpushed commits (`@{upstream}..HEAD`) + uncommitted, else the last commit; on a branch: since its merge-base; an argument overrides (22).
- **Behaviour**: first run in a repo asks once (the choice lives in that repo's `review.json`) whether to turn on the push reminder (off by default). Starts `reviewer`, shows its findings grouped by tier, offers to fix the ones the user picks (the main session fixes them, test-first). When the user dismisses a finding with a reason, suggests `/toolkit:learn-from-diff`. Writes the reviewed HEAD SHA to `.toolkit/cache/review.json` when the review finishes, whatever happened to the findings.
- The main session offers a review in one line after a meaningful change (a Feature Slice, a new Module); never runs it unasked.

**`reviewer`** (agent)
- **Description**: "Read-only reviewer that checks a diff against the repo's Profiles and reports findings by tier with principle ID, Profile and file:line. Use when a review of changes is requested."
- **Tools**: read-only (Read, Grep, Glob, Bash limited to `git` read commands and the opted-in tools' read APIs). `/toolkit:review` runs `adr.mjs check` over the same target and passes its findings in, so the agent's Bash stays git-only. Local only: no PR comments, not in CI.
- **Reads**: `index.md`, the cache files for the areas the diff touches (per file, its own repo's cache), workspace facts; the repo's ADR folder (`adr_prompt.folder`, default `docs/adr/`) and the system's IaC or platform repo's ADR folder (2.8).
- **Checks**: suppressions (a reason given), the judgment list (business-capability boundaries, clear intent over fewer lines, intent-named methods, error value vs exception, ignored results, member order, data-chain length, service locator use, the Advisor's shape) and the **security section** (per-resource authorisation 404/403, `AllowAnonymous` with a reason, no PII/secrets in logs and events, no tokens in the outbox, deny by default). Every principle whose Check names only the Reviewer (section 8). The **ADR section** (DEC, 2.8; runs `adr.mjs check` for the format and append-only facts): an ADR-worthy change no in-force ADR, principle, catalogue `default` or `not_worthy` entry covers (a superseded ADR covers nothing; a pattern is covered when an in-force ADR's text decides it); an `Overrides`/`Retires` citing no ADR, or an ADR overriding a principle with no Profile line; a new ADR missing a required section, `covers` or an alternative's pros and cons; a removal of something an in-force ADR covers with no superseding ADR: all *Default*. Editing or deleting an existing ADR: *Rule*. It skips what tools enforce (TLS-06), retired principles, and deferred rules (TLS-08); it never checks secrets (DLV-09).
- **Opted-in tools**: reads SonarQube (official MCP server, read-only tools) and the project's security tools where wired at init; tags their findings by tool and skips what they cover.
- **Severity**: *Rule* → must fix; *Default* → fix or state the reason; *Preference* → nit, at most 5. Each finding: principle ID, Profile, `file:line`, one-line fix.
- **Reads the cache, no skill preload** (build decision 2026-12-07): the agent reads `index.md` and the area files itself, per file from its own repo's cache, as the knowledge skills do; this works whether or not stack plugins are enabled, so SPEC 11's preload question is dropped. A principle whose `Check:` names only a tool is skipped even before init wires that tool.
- **Evals**: + a diff with a cross-Module reference to another Module's internals → MOD finding citing `core` + a diff adding an endpoint without authorization → security finding + a diff whose `#pragma warning disable` has no reason → suppression finding − a diff that only fails CA1502 → no finding (tool-enforced) − a project Profile retiring NET-21 and a diff with a primary constructor → no finding. (Built 2026-12-07 with a core principle instead: a project Profile retiring PAT-04 and a generic repository method; the NET-21 case belongs to `toolkit-dotnet`'s evals, step 7.) + a diff adding a package no ADR covers → DEC-01 finding + a diff editing a committed ADR → DEC-02 *Rule* finding.

### 5.10 `toolkit:learn-from-diff`

- **Description** (slash only): "Learns principles from a commit: asks why per change theme and updates Profiles. Use with /toolkit:learn-from-diff [ref|range]."
- **Input**: a ref or range; default the last commit.
- **Behaviour**: skips formatting-only, generated and lock files and changes that already follow a principle; groups the rest into themes. Per theme: states its guess (citing a related ID) and asks with a recommended answer; never records an inferred principle without the answer (*Rule*). Outcomes: new principle / amend an ID (wording, tier, exception) / one-off / project decision → ADR (holds only for this project and is ADR-worthy; written through `adr`, not counted toward the one-off-seen-3-times rule) / the toolkit broke a principle → fix the generating skill. Tier proposed ("always/never" → *Rule*, else *Default*). Asks which Profile (most specific in the list unless it generalises). Retires instead of deleting (`Retires {ID}: reason`).
- **Writes**: each answer to `learning-log.md` in the target Profile's root as soon as it is given (*Rule*; a new run resumes from it); edits shown and applied only on an explicit yes, committed in that Profile's repo with the diff ref in `Source:` and the message (*Rule*). A one-off seen 3 times is proposed as a principle. Never edits a Profile it can't commit to. Editing `default` needs the local clone path (`userConfig.default_profile_clone`, per machine).
- **Evals**: + "/toolkit:learn-from-diff HEAD~1" with a diff renaming methods to intent names → asks one themed question with a recommendation + resuming with a half-filled `learning-log.md` → continues at the next theme + a theme already covered by a principle → skipped − a formatting-only commit → "nothing to learn" − "learn React" → not triggered (slash only).

- **Built** (2026-12-13): scripted parts in `skills/learn-from-diff/learn.mjs` (`changes`, `targets`, `next-id`, `log`, `log-add`); the clone path is the plugin option `default_profile_clone` (`userConfig`, type directory), passed to the script as `${user_config.default_profile_clone}`. A shared Profile is editable only through a local clone the user names; the loader's cache clones are never edited. The rename eval became a commit with two themes: the rename (covered by PAT-04, skipped) and `TimeProvider` (asked).

### 5.11 `toolkit:create-profile`

- **Description** (slash only): "Creates a shared Profile (personal, team or customer). Use with /toolkit:create-profile."
- **Behaviour**: asks name, ID prefix and location (a git repo or path); scaffolds `profile.json`, `PROFILE.md`, empty `settings.json`; asks the system-wide convention questions (34) with scan values as defaults; offers to add it to the current repo's `profiles.json` (after `default`, before the project Profile); commits in the Profile's repo.
- **Evals**: + "/toolkit:create-profile" → asks name, prefix, location first + run in a repo with an existing list → inserts before `.toolkit/profile` + prefix already used by a listed Profile → asks for another − "make a profile page component" → not triggered.

- **Built** (2026-12-13): `skills/create-profile/create-profile.mjs` (`create` and `answers` and `add`, each with `--dry-run`; `questions` lists every system-scope question of init's list, whatever the repo's roles). The answers block in a shared Profile's `PROFILE.md` is headed "System answers".

### 5.12 `toolkit:init`

- **Description** (slash only): "Sets a repo up for the toolkit: project Profile, tools, config and build pipeline. Use with /toolkit:init."
- **Steps** (34, 25):
  1. Scan the repo (stacks, role, CI remote, existing tools and config).
  2. Show **one list** of every question for the repo's role, each with a default; scan findings marked as found and not asked; "decide later" allowed. Questions: app repo: stacks (found + planned, frontend framework), tools per concern + third-party security tools, CI platform, flag library + source, environments, IdP, secret mechanism, registry, cluster type + auth, build agents, telemetry destination, broker transport, frontend styling, CMS. Kubernetes repo: tools, CI platform, environments, secret mechanism, cluster type + auth, build agents. Bicep repo: tools, CI platform, environments, environment → subscription mapping, tag convention, build agents. Defaults: provider-specific only when the scan finds the provider (*Rule*); see 34 for the list. System-wide answers go into the shared Profile and are reused; nothing recorded is asked again.
  3. Write `profiles.json`, the project Profile, `.toolkit/.gitignore`, config from the stack plugins' templates (via their Scaffolder), Opengrep rules into `.toolkit/opengrep/{stack}/`, `settings.json`, and the build pipeline (build, tests, secret scan, dependency audit, OpenAPI drift + breaking change, image build + scan). Never application code.
  4. Tools: per chosen tool, show reason, official link, pinned version; install nothing without consent (TLS-02). Wire opted-in third-party security tools to the agent (MCP entry, CLI or API) when possible.
  5. Existing repo: run each chosen tool once, show violations per rule; zero → error directly; the rest asked one by one: enforce now (own commits) or defer (TLS-08). Report missing code baseline items; per item: scaffold now / defer / handle it myself.
  6. ADRs: list every non-default tool chosen (`alternative`, `optional`, `rejected`) and ask once: write all / pick / skip; each ADR lists the catalogue `default` among its alternatives, pre-filled from the catalogue (2.8). Enforce-or-defer choices get no ADR (the project Profile records them).
  7. Commit. On an empty repo, offer the Advisor.
- **Re-runs** show current answers, ask only what's new or missing, and never overwrite committed config without showing the diff and getting a yes.
- **Built** (2026-12-13): `skills/init/init.mjs` (`questions`, `write`, `pipeline`, each write with `--dry-run`). Answers live in the Profile's `settings.json` `answers` (scripts read them; merged across Profiles, so a shared Profile's system answers count) and are mirrored as prose in `PROFILE.md` between `init:answers` markers (2.3). The pipeline is generated from the chosen tools' catalogue entries; steps share `BASE` and `IMAGE`.
- **Evals**: + "/toolkit:init" in an empty .NET repo → one question list, no vendor defaults + in a repo with `main.bicep` and an Azure remote → Azure defaults shown + re-run after adding Go → asks only Go questions + existing repo with 40 CA1502 violations → asks enforce or defer − "initialize a git repo" → not triggered.

### 5.13 Stack knowledge skills

| Skill | Paths | Reads | Description (draft) |
|---|---|---|---|
| `toolkit-dotnet:dotnet` | `**/*.cs`, `**/*.csproj`, `**/*.sln*`, `**/Directory.Build.props` | `dotnet/{area}.md` the task touches (`solution`, `code`, `messaging`, `web`, `testing`) + `dotnet/general.md` | ".NET conventions: solution and project layout, Module projects, EF Core, Aspire, the MessageBus, endpoints, xUnit v3/Shouldly/NSubstitute, analyzers and build settings. Use when writing or changing C# or .NET project files." |
| `toolkit-go:go` | `**/*.go`, `go.mod` | `go.md` | "Go conventions: `cmd/` + `internal/{module}` layout, errors, fx wiring, handlers, slog, tests and linters. Use when writing or changing Go code or `go.mod`." |
| `toolkit-frontend:frontend` | `src/Modules/Frontend/**`, `**/*.svelte`, `**/*.vue`, `**/*.tsx`, `**/*.ts` (frontend repos), `**/playwright.config.*` | `frontend.md` | "Frontend conventions: BFF, feature folders, generated API client, HAL-driven actions, accessibility, Playwright page objects. Use when building or changing UI, pages or frontend tests." |
| `toolkit-infra:kubernetes` | `**/kustomization.yaml`, `**/overlays/**`, `**/base/**/*.yaml` | `kubernetes.md` | "Kubernetes with Kustomize: Host folders, base/components/overlays, ConfigMaps and Secrets, pod security defaults. Use when writing or changing manifests or overlays." |
| `toolkit-infra:bicep` | `**/*.bicep`, `**/bicepconfig.json` | `bicep.md` | "Azure infrastructure in Bicep: folder layout per subscription and resource group, naming, identity and private networking defaults. Use when writing or changing Bicep." |

**Evals** (each): + editing a matching file + a request naming the stack ("add a consumer in the Mailer API", "add a Go handler", "add a page object", "add an overlay for test", "add a Key Vault") + a request on the stack in a mixed repo − the same request for another stack (e.g. "add a Go handler" must not load `dotnet`) − a generic question with no stack ("what's a Module?") → the core skill, not the stack skill.

### 5.14 Scaffolders

`toolkit-dotnet:scaffold`, `toolkit-go:scaffold`, `toolkit-frontend:scaffold`, `toolkit-infra:scaffold`.

- **Trigger**: auto (descriptions: "Creates {stack} building blocks: … Use when asked to create, add or set up a new {list}."), the Advisor's hand-over, and `init` (config only).
- **Reads**: the stack's cache files + matching core areas; `project.md`; workspace facts.
- **Writes**: code **test-first through the TDD gate** (acceptance test red first; TST-03), config from `templates/` (committed config is the enforcement, TLS-05), new lazy answers into the project Profile.
- **Creates**: .NET: new system per shape, Module, Feature Slice, Consumer, Contracts, tests, architecture tests, `ServiceDefaults`, `Directory.Build.props`, `.editorconfig`, `BannedSymbols.txt`. Go: service, Module (`internal/{module}`, `module.go`), handler, tests, `.golangci.yml`, `.go-arch-lint.yml`. Frontend: Host (SPA + BFF or SSR as its own BFF), feature folder, generated API client, page object, `eslint.config.js`, `.dependency-cruiser.cjs`, `tsconfig.json`, `vitest.config.ts`, `stryker.config.json`. Infra: Kustomize Host folder (base/components/overlays), Bicep component, `bicepconfig.json`, PSRule options, conftest policies, kube-linter config. Each scaffolder shows the plan and waits for a yes; a plan holding an ADR-worthy choice (2.8) hands that choice to `adr` first. Packages the Scaffolder itself adds never prompt.
- **Evals** (each): + "Add a Payments module" + "Create a new Go service for notifications" + "Add an overlay for prod" − "Explain this Module" − "Refactor this method".

### 5.15 `toolkit-dotnet:extract-module`

- **Description** (slash only): "Extracts a Module into its own deployable service. Use with /toolkit-dotnet:extract-module {Module}."
- **Behaviour**: only on the user's instruction (MOD-05); presents the extraction checklist (own Host, `/internal/v{n}/` API, HttpClient implementation of `I{Module}Service`, transport switch, data, pipeline, manifests), confirms it, then executes test-first, same repo.
- **Evals**: + "/toolkit-dotnet:extract-module Billing" → checklist first, waits − "should Billing be its own service?" → Advisor, not this.

### 5.16 `toolkit:adr`

Source: ADR map (planning repo `.scratch/adr/`, tickets 01–08, 2026-12-13..15).

- **Description** (draft): "Architecture decision records: raises an ADR before an ADR-worthy decision, writes it, lists the ADRs in force and records skips. Use before adding a dependency or a base image, or introducing a broker or transport, database, cache, external service, event sourcing, sagas, a system shape change, or an Overrides or Retires of a principle; or with /toolkit:adr."
- **Trigger**: auto and `/toolkit:adr`; handed over by the Advisor, the Scaffolders' plan step, `learn-from-diff`, `init` and the hook's `additionalContext` after an approved install.
- **Reads**: `core/decisions.md`, the ADR folder (2.8), `settings.json` `adr_prompt`, the Tool Catalogue entry for a catalogue tool, workspace facts (other repos' ADR folders).
- **Behaviour**: the chat prompt and the four choices of 2.8; on *write*, fills the format from the conversation and writes the file into the change (editable until merged); for a catalogue tool, the `default` is an alternative, pre-filled; for a `rejected` tool, the Decision answers the rejection reason. Lists the current set on request. After writing, checks the workspace's other repos: the same decision in ADRs of three repos → offers a principle through `learn-from-diff`. Headless: decides and writes without asking (2.8).
- **Scripts**: `skills/adr/adr.mjs` over `hooks/lib/adr-log.mjs`: `next` (number), `current` (in force, read forward, the system's IaC repo included), `covers <ecosystem:id>`, `write` (JSON draft → markdown), `skip once|not-worthy`, `check [range]` (format gaps; edited or deleted ADRs). Test-first in `tests/adr-log.test.mjs`.
- **Hints** (`hints.json`): adr, decision record, architectural decision, supersede, trade-off.
- **Evals**: + "/toolkit:adr we chose Postgres over Cosmos" → writes an ADR with Cosmos as an alternative + "Add Polly for retries" → the ADR prompt before any install + "Use RabbitMQ for the order events" → the ADR prompt (pattern) + a project Profile with a `not_worthy` entry for the package → no prompt − "Bump EF Core to 10.0.2" − "Add Microsoft.EntityFrameworkCore.Design" beside EF Core (family) − "What is an ADR?" → answered, no ADR written.

---

## 6. Hooks

All hooks ship in `toolkit/hooks/hooks.json` (hint hooks in each plugin), are stack-neutral scripts, read `.toolkit/cache/settings.json` (built by the loader) and do nothing when their key has `enabled: false`. When a hook's tool is missing it lets the action through and the agent tells the user once per session with the catalogue's install hint, except the secret scan (TLS-07). A `PreToolUse` deny uses `permissionDecision: "deny"` with the reason; "ask" uses `permissionDecision: "ask"`.

### 6.1 Profile loader + workspace (`SessionStart`)

- **Matcher**: `startup|resume|clear|compact`.
- **Effect**: per repo in reach (the repo, or each repo under a workspace root): resolve `profiles.json` (none → `default`), fetch git Profiles into `cache/profiles/` (fetch only when the `ref` moved or on first use; offline → last fetched copy, with a one-line warning), skip stack Profiles of disabled plugins, write the cache (2.5). Inject: each repo's `index.md` + the workspace `workspace.md` + a one-line list of repos whose HEAD changed since the last scan (only the systems list + path if over ~8,000 chars). No workspace cache → injects no workspace part.
- **Settings**: none (always on).

### 6.2 Skill hints (`UserPromptSubmit`, in `toolkit`)

- **Effect**: keyword match on the prompt; injects one line, e.g. "toolkit hint: this may need the `toolkit:api` skill". Keywords in the plugin (`hooks/hints.json`), e.g. `toolkit`: module, contract, consumer, event, outbox, repository, result, endpoint, status code, flag, auth, permission, secret, log, trace, pipeline, deploy, Dockerfile, test, mutation, adr, decision record; `toolkit-dotnet`: .NET, C#, EF, Aspire, csproj; `toolkit-go`: golang, go.mod, Go-specific phrases ("in Go", "Go handler"; bare "Go" would match "go ahead"); `toolkit-frontend`: frontend, page, component, UI, CSS, Svelte, React, Vue, Angular, Blazor, Playwright, Vitest, ESLint, BFF; `toolkit-infra`: overlay, Kustomize, pod, namespace, ConfigMap, Helm (kubernetes); Bicep, resource group, Azure, Key Vault, private endpoint (bicep). "manifest" is left out: Bicep files are `manifest.bicep` too.
- **Settings**: none. One hook in `toolkit` holds every plugin's keywords (`hooks/hints.json`, keyed by skill); a stack plugin's skills are hinted only while that plugin is enabled (same check as the loader), so a disabled plugin gives no hints (decided 2026-12-11: no copy of the script per stack plugin).

### 6.3 TDD gate (`PostToolUse` Bash + `PreToolUse` Write|Edit|MultiEdit|NotebookEdit|Bash)

- **Records** (`PostToolUse` Bash): a command matching `tdd_gate.test_commands.*` → red or green from its output (one-line patterns per runner) into `.toolkit/cache/tdd/{session}.json`. The exact command `echo <refactor_marker>` on its own opens a refactor after green.
- **Blocks** (`PreToolUse`): a write to a file matching `tdd_gate.production_globs.*` and not `never_blocked_globs.*` is denied unless the last run was red, or a refactor is open after green; a refactor must end in a green run. Shell commands are never gated: what an agent reads or writes through Bash is ad-hoc work. A script that ships (a hook, tooling) is written with Write or Edit, so it is gated when it matches `production_globs`.
- **Settings** (`tdd_gate`): `enabled`, `refactor_marker`, `test_commands.{stack}`, `production_globs.{stack}`, `never_blocked_globs.{stack}`.
- Source: 05 (amended by 24), TST-03; the user-level `~/.claude/hooks/tdd_gate.py` and its pipe tests are the starting point.

### 6.4 Acceptance-test lock (`PreToolUse` Write|Edit|MultiEdit)

- **Effect**: while the gate's last state is red, a write to a file matching `acceptance_lock.globs.*` returns "ask"; only the user approves (TST-02).
- **Settings** (`acceptance_lock`): `enabled`, `globs.{stack}`.

### 6.5 Mutation gate (`PreToolUse` Bash `git commit*`)

- **Effect**: denies while the gate's last state is green and no mutation run has been recorded on the changed production files since; the reason names `mutation_gate.commands.{stack}` to run. A run is recorded by the `PostToolUse` recorder (6.3) when a mutation command finishes, with its score; below `threshold` the commit stays denied. A stack without a command passes and the agent tells the user it was skipped (TST-11).
- **Settings** (`mutation_gate`): `enabled`, `threshold`, `scope`, `commands.{stack}`, `exclude_globs.{stack}`.

### 6.6 Secret scan (`PreToolUse` Bash `git commit*`, `git push*`)

- **Effect**: runs the scanner on staged changes (commit) or the outgoing commits (push); a finding denies with the file and rule. Scanner missing → denies until installed or the user approves (`fail_closed`).
- **Settings** (`secret_scan`): `enabled`, `tool`, `fail_closed`. Source: DLV-09.

### 6.7 Opengrep (`PostToolUse` Write|Edit|MultiEdit)

- **Effect**: runs Opengrep with the rules in `opengrep.rules.{stack}` on the changed file; findings go back to Claude (`decision: "block"` + reason) so it fixes them in the next step.
- **Settings** (`opengrep`): `enabled`, `rules.{stack}`. Source: TLS-03, NET-21/22/23/31/46.

### 6.8 Push reminder (`PreToolUse` Bash `git push*`)

- **Effect**: when `review.json` has the reminder on, reports "N commits not reviewed since {sha}" and lets the push through. Off by default; asked at the first `/toolkit:review` (22).
- **Settings**: none (personal choice in `cache/review.json`).

### 6.9 ADR prompt (`PreToolUse` Bash|PowerShell|Write|Edit|MultiEdit)

Source: ADR map (planning repo `.scratch/adr/`, tickets 01–08, 2026-12-13..15).

- **Detects**: a new dependency from an install command or a manifest edit (package references before vs after), using `adr_prompt.manifests` from the enabled stacks' Profile settings (user 2026-12-15: settings, not an `adr.json` per plugin, since the hook can't locate other plugins' folders, e.g. under `--plugin-dir`; the loader already drops disabled stacks): per stack, ecosystem (`nuget`, `npm`, `go`, `image`) → manifest globs (`*.csproj`, `Directory.Packages.props`, `package.json`, `go.mod`, `Dockerfile`). Install commands (`dotnet add package`, `npm install`, `go get`, …) and the family rules are recognised per ecosystem in the hook's code. Family defaults: NuGet the first dotted segment, the first two for vendor prefixes (`Microsoft`, `System`, `Azure`, `AWSSDK`, `Google`); npm the scope, or `@types/x` beside `x`; Go the module root; images the repository without tag. Silent for a bump, a lockfile-only change, a family already in the manifest, a catalogue `default`, an in-force ADR's `covers` (the working tree included, so an ADR written first silences it), a `not_worthy` entry or a session skip.
- **Effect**: one `ask` naming every uncovered package; reason: "New dependency npm:left-pad has no ADR (DEC-01). Yes: install, then Claude offers the ADR. No: stop; tell Claude to skip or why. If no one can answer (headless), Claude writes the ADR first and retries." Approve → the install runs and `additionalContext` tells Claude to offer the ADR prompt (5.16). Reject → nothing reaches Claude and the turn ends (verified live, 2026-12-15). There is no documented headless signal, so it always asks; in `-p` the `ask` becomes a denial whose reason Claude reads. Also **denies** editing or deleting a committed ADR: "ADRs are append-only: write a new one that supersedes it" (DEC-02).
- **Facts** (live test 2026-12-15): `ask` prompts in every permission mode, `bypassPermissions` included; approve passes every hook's `additionalContext`; `systemMessage` never reaches Claude; with two `ask`s the dialog shows one reason, not reliably the same hook's.
- **Enforcement**: DEC-01 (uncovered new dependencies) and DEC-02 (committed ADRs not edited); its section 8 row is added with `core/decisions.md` in build step 12 (the plugin-repo test requires every ID in that table to exist).
- **Settings** (`adr_prompt`): `enabled` (the loader sets `false` when DEC-01 is retired), `folder` (default `docs/adr`), `not_worthy: [{ covers, reason }]`, `manifests: { stack: { ecosystem: [globs] } }`. *Committed* ADR = on the trunk (`origin/main`, `origin/master`, else local `main`/`master`), so an ADR still on a branch or unpushed stays editable until merged. State `.toolkit/cache/adr/{session}.json`. Pipe tests in `tests/adr-prompt-hook.test.mjs`.

---

## 7. Tool Catalogue

Ships as data in `toolkit/catalogue/` (JSON, like every script-read file; build decision 2026-12-13): `tools/{id}.json` per tool (status `default`, `alternative`, `optional` or `opt-in`; licence, why, official link, pinned version + release date, install kind with a checksum per platform asset or the registry's package hash, image by tag + digest where it runs in Docker, run modes (native; Docker only where there's no simple native install), hook command, CI command, config template paths, principle IDs), `cells.json` (the options per `concern/stack`, each a list of tools used together), `rejected.json` (name + reason). The CI command is one shell line, the same on Azure DevOps and GitHub Actions; init's pipeline templates wrap it per platform and install the tool from the entry's pinned asset and checksum. Install hints are built from the entry (`hooks/lib/catalogue.mjs`). Versions are pinned when building and then by Renovate. Every entry meets TLS-01, except opt-in entries a project already uses. The first option per cell is the recommended one; K8S-50 adds a Kubernetes validation cell (kustomize + kubeconform).

| Concern | .NET | Go | TS/Svelte | Bicep | Kubernetes | Cross-stack |
|---|---|---|---|---|---|---|
| Code rules | Built-in CA/IDE + `EnforceCodeStyleInBuild`; BannedApiAnalyzers (MIT); VS Threading analyzers (MIT) | golangci-lint v2 (GPL-3.0, unmodified) with `nolintlint`, `gosec`, `depguard`, … | ESLint + `eslint-plugin-svelte` (MIT); `tsc --strict` | Bicep linter (built in) | kube-linter (Apache-2.0) | Opengrep (LGPL-2.1, unmodified), own rules per stack |
| Architecture rules | ArchUnitNET (Apache-2.0) | `internal/` + go-arch-lint (MIT) | dependency-cruiser (MIT) | — | conftest (Apache-2.0) + own Rego | — |
| Secrets | — | — | — | — | — | gitleaks (MIT; binary, not the licensed Action); Betterleaks once v2 is stable |
| Vulnerabilities + SBOM | `NuGetAudit` (NU1903/NU1904 as errors) | govulncheck (BSD-3; text mode as gate) | `npm audit --audit-level=high` | — | — | Grype (`--fail-on high`) + Syft (Apache-2.0) for images; Trivy only pinned by version and SHA |
| Dependency updates | — | — | — | — | — | Renovate (AGPL-3.0, unmodified; ADO + GitHub) |
| IaC policy | — | — | — | PSRule for Azure (MIT); Checkov optional | conftest | — |
| Mutation testing | Stryker.NET (Apache-2.0) | Gremlins (Apache-2.0, 0.x, pinned) | StrykerJS (Apache-2.0) | — | — | — |
| API contract | built-in OpenAPI + oasdiff | oasdiff | — | — | — | oasdiff (breaking-change check) |

**Optional, never recommended by default**: Meziantou.Analyzer, Roslynator, JetBrains InspectCode (only when `.DotSettings` exist), arch-go, avito-tech/go-mutesting, Checkov.
**SonarQube** (opt-in, only when the project already uses it): scanner in CI; the Reviewer reads issues, quality gate and hotspots through the official MCP server (`sonarsource/sonarqube-mcp`), read-only tools allowed only. Feature-branch reads need a paid tier. `SonarAnalyzer.CSharp` is not in the catalogue (31).
**Rejected**: SonarQube as a default, CodeQL (paid for private code), NetArchTest, StyleCop wholesale, Semgrep registry rules, TruffleHog, Dependabot, kube-score, zimmski/go-mutesting, `SonarAnalyzer.CSharp`, an own Roslyn analyzer package (26, 31, 25).

Sources: 25, 26, 31 (research files on branches `research/rule-enforcement-tooling`, `research/go-tools-and-sonarqube`).

---

## 8. Enforcement table

Each principle's `Check:` points at a row here. Everything not listed is checked by the **Reviewer** (judgment list, section 5.9). Where a principle names both a tool and the Reviewer, the tool fails first and the Reviewer covers what the tool can't express.

| Mechanism | Runs | Config (committed) | Principles |
|---|---|---|---|
| Built-in CA/IDE rules | IDE, build, CI | `.editorconfig`, `Directory.Build.props` | STR-01 (CA1502 at 3), STR-16, NET-20 (CA1852), NET-21 (IDE0290 off), NET-30 (CA1822), NET-38 (CA2016), NET-40, NET-42 (CA1848, CA2254), NET-46 (CA1502) |
| BannedApiAnalyzers | IDE, build, CI | `BannedSymbols.txt` | OBS-01, PAT-01, PAT-08, PAT-09, PAT-10, PAT-12, SEC-01, TST-08, NET-08, NET-10, NET-32, NET-65, NET-70, NET-80 |
| VS Threading analyzers | IDE, build, CI | `Directory.Build.props` | STR-11, STR-13, NET-38 |
| ArchUnitNET | `dotnet test`, CI | architecture tests per Module | MOD-08, MOD-09, MOD-10, MOD-11, MOD-15, MOD-18, MSG-01, NET-01, NET-02, NET-04, NET-06, NET-20 |
| golangci-lint | IDE, build, CI | `.golangci.yml` | PAT-07 + GO-10 (errcheck), STR-01 + GO-30 (cyclop), STR-03 + GO-31 (funlen), STR-11 + GO-17 (contextcheck), STR-15 (nolintlint), OBS-03 + GO-42 (sloglint), GO-03 + GO-44 (depguard), GO-11 (errorlint, ST1005), GO-14 (recvcheck, gocritic `ptrToRefParam`), GO-15 (gochecknoglobals, gochecknoinits), PAT-09 + GO-21 + GO-22 (forbidigo), GO-17 + GO-32 (revive), GO-33 (govet) |
| go-arch-lint | CI, hook | `.go-arch-lint.yml` | MOD-08, GO-01, GO-02 |
| ESLint (+ typescript-eslint, Playwright, eslint-comments and the framework's plugin) | IDE, hook, CI | `eslint.config.js` | STR-01, STR-03, STR-04, STR-11, STR-15, FE-01, FE-10, FE-14, FE-20, FE-23, FE-41, FE-42 |
| dependency-cruiser | hook, CI | `.dependency-cruiser.cjs` | FE-03, FE-42 |
| `tsc --strict` | build | `tsconfig.json` | FE-01 |
| Opengrep (own rules) | hook (6.7), CI | `.toolkit/opengrep/{stack}/` | PAT-15, STR-08, STR-15, NET-10, NET-21, NET-22, NET-23, NET-30, NET-31, NET-46, GO-11 (`return nil, nil`), GO-17 (ctx in a struct) |
| Bicep linter | IDE, hook, CI | `bicepconfig.json` | BCP-11, BCP-41 |
| PSRule for Azure | CI | `ps-rule.yaml` | BCP-20, BCP-21, BCP-30, BCP-31, BCP-41, DLV-10, SEC-08 |
| conftest (own Rego) | hook, CI | `policy/` | DLV-03, K8S-02, K8S-04, K8S-11, K8S-21, K8S-30, K8S-40, K8S-41, K8S-50 |
| kube-linter | hook, CI | `.kube-linter.yaml` | OBS-08, STR-15, K8S-30, K8S-40, K8S-41, K8S-50 |
| gitleaks (secret scan) | hook (6.6), CI | `.gitleaks.toml` | DLV-09, SEC-07, K8S-21, NET-66 |
| Dependency audit (`NuGetAudit`, govulncheck, `npm audit`) | build, CI | `Directory.Build.props`, pipeline | SEC-11, DLV-11, GO-61 |
| Image scan + SBOM (Grype + Syft) | CI | pipeline | DLV-12, NET-78 |
| Renovate | scheduled pipeline | `renovate.json` | DLV-13 |
| Pipeline config (init) | CI | pipeline YAML | DLV-01, DLV-02, DLV-05, DLV-06, DLV-08, FE-11, FE-22 |
| OpenAPI drift + oasdiff | CI | pipeline | API-02, API-06, NET-60, GO-40 |
| TDD gate | hook (6.3) | `settings.json` `tdd_gate` | TST-01, TST-03, TST-04, FE-40 |
| Acceptance-test lock | hook (6.4) | `settings.json` `acceptance_lock` | TST-02 |
| Mutation gate | hook (6.5), CI | `settings.json` `mutation_gate` | TST-11, NET-84, GO-51 |
| ADR prompt | hook (6.9) | `settings.json` `adr_prompt` | DEC-01, DEC-02 |
| Tests themselves (acceptance, framework, validation) | `test`, CI | — | API-04, API-05, API-12, API-13, OBS-05, MSG-05, MSG-09, MSG-12, MSG-13, NET-53, NET-61, NET-83, GO-04, SEC-02 (401 per endpoint) |
| Plugin contents / catalogue review | plugin repo CI | — | TLS-01, TLS-02, TLS-03, TLS-07, NET-47 |
| Committed config + project Profile | — | Profile overrides with config comments | TLS-04, TLS-05, TLS-08, NET-45 |

The plugin repo's own CI checks that every README lists every component, every principle's Check names a row here or the Reviewer, and every eval suite passes (`claude plugin eval`). Built (2026-12-13) as `tests/plugin-repo.test.mjs` in `.github/workflows/ci.yml` (every tool installed from the catalogue, no test may skip); the eval suites run locally (`claude plugin eval`, `scripts/eval-stack.sh`, `--runs 1`), because they use the maintainer's Claude subscription rather than an API key.

---

## 9. Install

Everything installs from git; no absolute paths in committed config; per-machine values only in user settings (29).

1. In `~/.claude/settings.json` on each machine: add the `engineering-toolkit` marketplace by git URL and enable `toolkit` plus the stack plugins wanted (or enable per project in `.claude/settings.json`). Private repos use existing git credentials.
2. Plugins track commits (no `version` pinned) unless a project pins one; auto-update for the marketplace is turned on explicitly.
3. To edit the `default` Profile with `/toolkit:learn-from-diff`: clone the toolkit repo and set `userConfig.default_profile_clone` to that path (per machine); a local-path marketplace on that clone loads edits live.
4. In each repo: `/toolkit:init`. At a multi-repo folder: `/toolkit:scan-workspace` once.
5. Tools are installed by the user from the catalogue's install hint, after `init` names them.

---

## 10. Build order

Each step ends with its evals or tests green; everything test-first.

1. **Marketplace skeleton**: `marketplace.json`, five empty plugins with `plugin.json` and README stubs; the Default Profile group in `plugins/toolkit/profiles/default/`.
2. **Profile loader** (6.1): `profiles.json` resolution, git fetch, concatenation into the cache, settings merge, index; tested on fixtures (single repo, multi-repo root, overrides, disabled plugin, offline).
3. **Process hooks**: TDD gate (port `~/.claude/hooks/tdd_gate.py` with its pipe tests), acceptance lock, mutation gate, secret scan, then remove the user-level gate.
4. **Core knowledge skills** (5.1–5.6) + hint hooks; eval suites with near-miss negatives.
5. **`scan-workspace`** + workspace part of `SessionStart`.
6. **Reviewer** (`review` + `reviewer`), incl. the security section and the push reminder.
7. **Stack plugins**: `dotnet`, then `go`, `frontend`, `kubernetes` + `bicep`: knowledge skill, templates, Opengrep rules (tested, 31), Scaffolder.
8. **Tool Catalogue** data + **`init`** (needs templates from step 7).
9. **Advisor**, **`extract-module`**.
10. **`learn-from-diff`**, **`create-profile`**.
11. Plugin repo CI: README completeness, Check → section 8 coverage, evals.
12. **ADR support** (2.8): `core/decisions.md`; `adr-log.mjs` + `adr.mjs` (test-first); the ADR prompt hook (6.9) and `adr_prompt.manifests` in the stack Profiles' settings; the `adr` skill (5.16) + hints; the edits to the Advisor, Reviewer, `learn-from-diff`, `init` and Scaffolders; evals.

---

## 11. Verify when building

- ~~**Multi-repo root**~~: done 2026-12-06 (2.6): hooks and skills map a file path to its repo; the loader builds one cache per repo.
- ~~**`skills:` preload across plugins**~~: dropped 2026-12-07; the `reviewer` reads the cache files directly (5.9).
- **`paths`-scoped skills**: whether they cost context before a match, and whether they can still trigger from a prompt alone (01). The docs don't say (checked 2026-12-11); the stack knowledge skills ship without `paths` until a session check (`/context`, before and after touching a matching file) settles it.
- **Stack plugin evals**: `claude plugin eval` skips a plugin whose `dependencies` are missing, and loads only the target; `scripts/eval-stack.sh` evaluates a copy without `dependencies` (2026-12-11). Cases that need `toolkit`'s hooks or skills can't run that way yet.
- **Mutation tool flags**: Stryker.NET `--since` / `--break-at`, StrykerJS `--incremental` against the pinned versions; Gremlins done 2026-12-12 (0.8.0: `--diff HEAD --fail-on timed-out,errored --threshold-efficacy 80`) (`settings.json` comments).
- ~~**golangci-lint linter names**~~: done 2026-12-12 against golangci-lint 2.16.0 (GO-14: `recvcheck`, gocritic `ptrToRefParam`; GO-15: `gochecknoglobals`, `gochecknoinits`); each tested in `tests/go-templates.test.mjs`.
- **Go flag provider** for the OpenFeature SDK when no provider is chosen (33).
- **Hook output formats**: `permissionDecision` "ask"/"deny" against the Claude Code version in use; hook timeout for mutation runs. `PostToolUse` `decision: "block"` + `reason` verified 2026-12-11 (Claude Code 2.1.346): the reason reaches Claude right after the write.
- **Opengrep rule ids**: ids can't contain `/`; the rules use `{stack}.{name}` (e.g. `dotnet.no-try-out`) in `.toolkit/opengrep/{stack}/{name}.yaml`, so a Profile's `dotnet/no-try-out` names the file (2026-12-11).
- **gitleaks → Betterleaks** switch once Betterleaks v2 is stable (26).
- **ADR prompt** (6.9): the `PowerShell` tool's matcher name and input; that a manifest edit's before/after is readable in `PreToolUse` (`Edit` gives old/new strings, `Write` the whole file); that in `-p` Claude reads the `ask` reason and retries after writing the ADR (verified 2026-12-15 with a `claude -p` run, Skill disallowed: the `ask` arrives as a denial with the reason, Claude writes `docs/adr/0001-…` with itself as author and `covers: [image:python]`, and the retry passes because the working-tree ADR covers it).
