# Profile: core

The language-neutral principles of the Default group: **what** to do and **why**. Stack Profiles (`dotnet`, `go`, `frontend`, `kubernetes`, `bicep`) say **how**, and cite the `core` ID they implement.

## How to read a Profile

- Profiles are read in the repo's listed order (`.toolkit/profiles.json`). On the same topic, the Profile read **last wins**, whatever the tier. A later Profile names what it replaces: `Overrides MOD-03: …` or `Retires MOD-03: <reason>`.
- When it is unclear which instruction applies, **ask the user** before acting.
- Every principle has a heading ID (`### {AREA}-{nn} Title`), never reused, and these fields:
  - **Tier**: *Rule* (always; the Reviewer flags every violation), *Default* (unless there is a stated reason, written next to the deviation), *Preference* (taste; at most a note, never blocking).
  - **Why**: the reason, so edge cases can be judged.
  - **Check**: what enforces it: a tool + rule ID + config file (the build fails first), or the Reviewer (judgment).
  - **Source**: the ticket (`.scratch/engineering-toolkit/issues/{nn}-*.md` in the toolkit repo) or commit it came from.
- Examples marked *e.g.* are examples, not closed lists.

## Areas

| File | Prefix | Covers |
|---|---|---|
| `modules.md` | `MOD` | System shapes, Modules, Contracts, sharing, extraction |
| `messaging.md` | `MSG` | Communication between Modules: public API, events, commands |
| `patterns.md` | `PAT` | Data access, domain, errors, configuration, mapping, dependencies |
| `structure.md` | `STR` | Size, complexity, construction, flow, naming, comments |
| `testing.md` | `TST` | Double-loop TDD, layout, fakes, mutation testing |
| `api.md` | `API` | HTTP API style, errors, versioning, HAL |
| `observability.md` | `OBS` | Logs, traces, metrics, health |
| `security.md` | `SEC` | Identity, authorization, secrets, hardening |
| `delivery.md` | `DLV` | CI/CD, images, promotion, supply chain |
| `flags.md` | `FLG` | Feature flags |
| `tools.md` | `TLS` | Which tools may enforce rules, and how |
| `decisions.md` | `DEC` | ADRs: when a decision gets one, format, append-only |
