# Profile `core`

The language-neutral principles of the Default group: **what** to do and **why**. Every stack Profile cites the `core` ID it implements. It is read while the `toolkit` plugin is enabled.

## Files

| File | Prefix | Covers |
|---|---|---|
| [`modules.md`](modules.md) | `MOD` | System shapes, Modules, Contracts, sharing, extraction |
| [`messaging.md`](messaging.md) | `MSG` | Communication between Modules: public API, events, commands |
| [`patterns.md`](patterns.md) | `PAT` | Data access, domain, errors, configuration, mapping, dependencies |
| [`structure.md`](structure.md) | `STR` | Size, complexity, construction, flow, naming, comments |
| [`testing.md`](testing.md) | `TST` | Double-loop TDD, layout, fakes, mutation testing |
| [`api.md`](api.md) | `API` | HTTP API style, errors, versioning, HAL |
| [`observability.md`](observability.md) | `OBS` | Logs, traces, metrics, health |
| [`security.md`](security.md) | `SEC` | Identity, authorization, secrets, hardening |
| [`delivery.md`](delivery.md) | `DLV` | CI/CD, images, promotion, supply chain |
| [`flags.md`](flags.md) | `FLG` | Feature flags |
| [`tools.md`](tools.md) | `TLS` | Which tools may enforce rules, and how |
| [`decisions.md`](decisions.md) | `DEC` | ADRs: when a decision gets one, the format, append-only |

[`PROFILE.md`](PROFILE.md) opens the Profile and explains how to read every Profile: order, tiers and fields.

## Settings

[`settings.json`](settings.json): Hook settings for every stack: `tdd_gate`, `acceptance_lock`, `mutation_gate`, `secret_scan`, `opengrep`, `adr_prompt` (with the `image` ecosystem for Dockerfiles).

## Used by

the knowledge skills [`modules`](../../../skills/modules/README.md), [`patterns`](../../../skills/patterns/README.md), [`testing`](../../../skills/testing/README.md), [`api`](../../../skills/api/README.md), [`security`](../../../skills/security/README.md), [`delivery`](../../../skills/delivery/README.md), and [`adr`](../../../skills/adr/README.md); the [Reviewer](../../../docs/reviewer-agent.md) checks every principle whose `Check:` names it.

## See also

- [How Profiles work](../README.md)
- Principles change through `/toolkit:learn-from-diff` in a toolkit clone; a project changes one for itself with an `Overrides` or `Retires` line in its project Profile.
