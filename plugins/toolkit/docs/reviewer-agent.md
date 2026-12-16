# Reviewer agent `toolkit:reviewer`

A read-only subagent ([`agents/reviewer.md`](../agents/reviewer.md)) that checks a change against the Profiles that apply to it and reports findings by tier, each with the principle ID, the Profile it came from and `file:line`. It never edits, commits or posts anywhere; its Bash use is limited to `git` read commands.

## How it starts

Started by [`/toolkit:review`](../skills/review/README.md), which passes it the target and the ADR check's findings.

## What it reads

- per changed file, its own repo's `.toolkit/cache/profile/`: `index.md`, the area files the change touches, `core/structure.md`, `core/general.md`, `project.md`
- the workspace facts when present
- the repo's ADRs (and the system's IaC repo's), read oldest first

## What it does and writes

- Checks every principle whose `Check:` names the Reviewer, suppressions without a reason (STR-15), the judgment list (boundaries, intent, naming, errors, member order …), the security section (SEC-13) and the ADR section (DEC-01..05).
- Skips what a tool or hook enforces (TLS-06), retired and deferred principles, secrets (the secret scan owns them), formatting and generated files.
- Reports **Must fix** (Rule), **Fix or state the reason** (Default), **Nits** (Preference, at most 5); "No findings." names the cache files it read.

## Example

A diff where Payments references the Orders implementation → `MOD-08 (default/core) src/…/Payments.csproj:4: references Acme.Module.Orders; only Contracts may cross. Fix: reference Acme.Module.Orders.Contracts.`

## See also

- [`reviewer.md`](../agents/reviewer.md): the agent's instructions
- [Review skill](../skills/review/README.md)
- [toolkit plugin](../README.md)
