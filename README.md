# engineering-toolkit

A plugin marketplace for **Claude Code** and **GitHub Copilot** that makes the agent work by a set of engineering principles: test-first, clear Module boundaries, secure and observable APIs, reproducible delivery, and decisions recorded as ADRs. The principles live in **Profiles**; **skills** tell Claude which ones to read and how to apply them; **hooks** enforce the process (no production code without a red test, no commit without mutation testing, no secrets, no undecided dependencies); a read-only **Reviewer** checks changes.

## The plugins

| Plugin | What it adds |
|---|---|
| [`toolkit`](plugins/toolkit/README.md) | The core: Profiles and their loader, knowledge skills, Advisor, Reviewer, workflow commands (`init`, `review`, `adr`, `learn-from-diff`, …) and the process hooks. Always needed |
| [`toolkit-dotnet`](plugins/toolkit-dotnet/README.md) | .NET conventions, Scaffolder, Module extraction, config templates |
| [`toolkit-go`](plugins/toolkit-go/README.md) | Go conventions, Scaffolder, config templates |
| [`toolkit-frontend`](plugins/toolkit-frontend/README.md) | Frontend conventions, Scaffolder, config templates |
| [`toolkit-infra`](plugins/toolkit-infra/README.md) | Kubernetes (Kustomize) and Bicep conventions, Scaffolder, policy templates |

## Install

**Claude Code**

1. Add the marketplace and enable `toolkit` plus the stack plugins you want: `claude plugin marketplace add <this repo's git URL>`, then `claude plugin install toolkit@engineering-toolkit` (and e.g. `toolkit-dotnet@engineering-toolkit`). Node.js must be on the PATH (the hooks are Node scripts with no dependencies).

**GitHub Copilot CLI** (one source, both hosts; details, limits and what to verify in [docs/COPILOT.md](docs/COPILOT.md)): `copilot plugin marketplace add Inx51/engineering-toolkit`, then `copilot plugin install toolkit@engineering-toolkit` (and the stack plugins). Copilot reads the same marketplace and skills; a small host adapter lets the hooks speak Copilot's format. The Copilot cloud agent does not load plugins.

**Then, on either host**

2. In each repo: `/toolkit:init`. In a folder holding several repos: `/toolkit:scan-workspace` once.
3. Install the tools `init` names (it never installs anything itself), from each tool's pinned install hint.
4. To edit the Default Profiles: clone this repo and set the `toolkit` option `default_profile_clone` to the clone's path.

## The basics, walked through

1. **Session start**: the [Profile loader](plugins/toolkit/hooks/README.md#profile-loader) reads the repo's Profile list (`.toolkit/profiles.json`: `default`, any shared Profiles, the project Profile), caches every principle in `.toolkit/cache/profile/` and injects an index of principle IDs. Hook settings are merged into `.toolkit/cache/settings.json`.
2. **Setting up a repo**: [`/toolkit:init`](plugins/toolkit/skills/init/README.md) asks everything once (stacks, tools, CI, environments …), writes the project Profile, each stack's config and the build pipeline.
3. **Deciding the shape**: for a new system or capability the [Advisor](plugins/toolkit/skills/advisor/README.md) states the shape and the signal behind it and waits; the stack's Scaffolder then builds it.
4. **Writing code**: knowledge skills ([`testing`](plugins/toolkit/skills/testing/README.md), [`api`](plugins/toolkit/skills/api/README.md), …) load by their descriptions. The [TDD gate](plugins/toolkit/hooks/README.md#tdd-gate) denies production code until a test has run red; the [acceptance-test lock](plugins/toolkit/hooks/README.md#acceptance-test-lock) stops a red acceptance test from being rewritten to pass.
5. **New dependencies and approaches**: the [`adr`](plugins/toolkit/skills/adr/README.md) skill raises an ADR first (options, recommendation, then write / skip once / not ADR-worthy here / turn off); the [ADR prompt hook](plugins/toolkit/hooks/README.md#adr-prompt) is the safety net for installs nothing covers.
6. **Committing**: the [mutation gate](plugins/toolkit/hooks/README.md#mutation-gate) wants a mutation run after green; the [secret scan](plugins/toolkit/hooks/README.md#secret-scan) runs gitleaks on the staged files.
7. **Reviewing and pushing**: [`/toolkit:review`](plugins/toolkit/skills/review/README.md) starts the [Reviewer](plugins/toolkit/docs/reviewer-agent.md); findings come as Must fix / Fix or state the reason / Nits with principle IDs. The [push reminder](plugins/toolkit/hooks/README.md#push-reminder) names unreviewed commits.
8. **Learning**: [`/toolkit:learn-from-diff`](plugins/toolkit/skills/learn-from-diff/README.md) asks why a change was made and records the answer as a principle, an override, an ADR or a one-off.

Principle tiers: *Rule* (always), *Default* (unless a reason is written next to the deviation), *Preference* (taste). A project changes a principle for itself with `Overrides {ID}: …` or a `Retires` line in its project Profile, citing an ADR for the reason.

## README index

| Component | Kind | README |
|---|---|---|
| `toolkit` plugin | Plugin | [plugins/toolkit/README.md](plugins/toolkit/README.md) |
| `toolkit-dotnet` plugin | Plugin | [plugins/toolkit-dotnet/README.md](plugins/toolkit-dotnet/README.md) |
| `toolkit-go` plugin | Plugin | [plugins/toolkit-go/README.md](plugins/toolkit-go/README.md) |
| `toolkit-frontend` plugin | Plugin | [plugins/toolkit-frontend/README.md](plugins/toolkit-frontend/README.md) |
| `toolkit-infra` plugin | Plugin | [plugins/toolkit-infra/README.md](plugins/toolkit-infra/README.md) |
| `toolkit:modules` | Knowledge skill | [skills/modules](plugins/toolkit/skills/modules/README.md) |
| `toolkit:patterns` | Knowledge skill | [skills/patterns](plugins/toolkit/skills/patterns/README.md) |
| `toolkit:testing` | Knowledge skill | [skills/testing](plugins/toolkit/skills/testing/README.md) |
| `toolkit:api` | Knowledge skill | [skills/api](plugins/toolkit/skills/api/README.md) |
| `toolkit:security` | Knowledge skill | [skills/security](plugins/toolkit/skills/security/README.md) |
| `toolkit:delivery` | Knowledge skill | [skills/delivery](plugins/toolkit/skills/delivery/README.md) |
| `toolkit:advisor` | Skill | [skills/advisor](plugins/toolkit/skills/advisor/README.md) |
| `toolkit:adr` | Skill | [skills/adr](plugins/toolkit/skills/adr/README.md) |
| `toolkit:scan-workspace` | Skill | [skills/scan-workspace](plugins/toolkit/skills/scan-workspace/README.md) |
| `toolkit:save-session` | Skill | [skills/save-session](plugins/toolkit/skills/save-session/README.md) |
| `toolkit:resume-session` | Skill | [skills/resume-session](plugins/toolkit/skills/resume-session/README.md) |
| `/toolkit:init` | Slash command | [skills/init](plugins/toolkit/skills/init/README.md) |
| `/toolkit:review` | Slash command | [skills/review](plugins/toolkit/skills/review/README.md) |
| `/toolkit:learn-from-diff` | Slash command | [skills/learn-from-diff](plugins/toolkit/skills/learn-from-diff/README.md) |
| `/toolkit:create-profile` | Slash command | [skills/create-profile](plugins/toolkit/skills/create-profile/README.md) |
| Reviewer | Agent | [reviewer agent](plugins/toolkit/docs/reviewer-agent.md) |
| Profile loader, skill hints, TDD gate, acceptance-test lock, mutation gate, secret scan, push reminder, Opengrep, ADR prompt | Hooks | [hooks](plugins/toolkit/hooks/README.md) |
| Tool Catalogue | Reference data | [catalogue](plugins/toolkit/catalogue/README.md) |
| Default Profile group | Profiles | [profiles/default](plugins/toolkit/profiles/default/README.md) |
| `core` | Profile | [profiles/default/core](plugins/toolkit/profiles/default/core/README.md) |
| `dotnet` | Profile | [profiles/default/dotnet](plugins/toolkit/profiles/default/dotnet/README.md) |
| `go` | Profile | [profiles/default/go](plugins/toolkit/profiles/default/go/README.md) |
| `frontend` | Profile | [profiles/default/frontend](plugins/toolkit/profiles/default/frontend/README.md) |
| `kubernetes` | Profile | [profiles/default/kubernetes](plugins/toolkit/profiles/default/kubernetes/README.md) |
| `bicep` | Profile | [profiles/default/bicep](plugins/toolkit/profiles/default/bicep/README.md) |
| This repo's project Profile | Profile | [.toolkit/profile](.toolkit/profile/README.md) |
| `toolkit-dotnet:dotnet` | Knowledge skill | [skills/dotnet](plugins/toolkit-dotnet/skills/dotnet/README.md) |
| `toolkit-dotnet:scaffold` | Skill | [skills/scaffold](plugins/toolkit-dotnet/skills/scaffold/README.md) |
| `/toolkit-dotnet:extract-module` | Slash command | [skills/extract-module](plugins/toolkit-dotnet/skills/extract-module/README.md) |
| `toolkit-go:go` | Knowledge skill | [skills/go](plugins/toolkit-go/skills/go/README.md) |
| `toolkit-go:scaffold` | Skill | [skills/scaffold](plugins/toolkit-go/skills/scaffold/README.md) |
| `toolkit-frontend:frontend` | Knowledge skill | [skills/frontend](plugins/toolkit-frontend/skills/frontend/README.md) |
| `toolkit-frontend:scaffold` | Skill | [skills/scaffold](plugins/toolkit-frontend/skills/scaffold/README.md) |
| `toolkit-infra:kubernetes` | Knowledge skill | [skills/kubernetes](plugins/toolkit-infra/skills/kubernetes/README.md) |
| `toolkit-infra:bicep` | Knowledge skill | [skills/bicep](plugins/toolkit-infra/skills/bicep/README.md) |
| `toolkit-infra:scaffold` | Skill | [skills/scaffold](plugins/toolkit-infra/skills/scaffold/README.md) |
| GitHub Copilot support | Guide | [docs/COPILOT.md](docs/COPILOT.md) |

## Developing this repo

- `npm test` runs every test (`node --test`); hooks are tested by piping real events into the scripts. CI (`.github/workflows/ci.yml`) installs every catalogued tool and fails when a test skips.
- Evals run locally only: `claude plugin eval plugins/toolkit --ablation none --runs 1` (stack plugins via `scripts/eval-stack.sh`).
- After editing `plugins/toolkit/hooks/hooks.json`, run `node scripts/build-copilot.mjs` and commit `plugins/toolkit/copilot/hooks.json`; a test fails when it is stale.
- [`docs/SPEC.md`](docs/SPEC.md) is the full specification; [`BUILD.md`](BUILD.md) tracks the build and its decisions.
