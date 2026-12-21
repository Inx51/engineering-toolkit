---
name: security
description: "Security and observability: authentication, authorization and permissions, secrets, hardening; logging, tracing, metrics and health. Use when deciding who may do what (an endpoint or message needs access rules), handling identity or secrets, adding logs or traces, or anything with PII."
---

# Security

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/security.md`, `core/observability.md`, `core/general.md`
- `project.md` (this repo's and its system's answers: the identity provider, environments)
- the stack's web file when there is one, e.g. `dotnet/web.md`

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **An access rule** ("only the owner may…"): a permission checked at the endpoint, plus the per-resource check in the handler or domain; the acceptance scenarios include the 401 and 403 cases.
- **A secret**: find where the system gets it without one (managed identity, federated credential) before adding any setting; a value that must stay secret never enters the repo, a config file or a log.
- **Logs**: structured, at the level the principle names, through the stack's logging style; PII is left out or masked.
- **The provider** (identity, secret store, telemetry backend) comes from `project.md`; when it is not there, ask rather than assume one.

## Explaining a choice

Cite the principle ID (e.g. `SEC-04`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
