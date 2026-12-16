# ADRs `toolkit:adr`

Architecture decision records: one decision for one repo, with its context, the alternatives and why the choice won. The skill raises an ADR **before** an ADR-worthy change (like the acceptance test before the code), writes it in the toolkit's format, lists the ADRs in force and records skips. ADRs are append-only: a later ADR supersedes an earlier one, nothing is edited once merged.

## How it starts

Automatically, by its description: before a new dependency, base image, broker, database, cache, external service or new approach (event sourcing, sagas), or an Overrides/Retires of a principle. Or `/toolkit:adr [decision | list]`. Also handed over by the ADR prompt hook after an approved install, and by the Advisor, the Scaffolders, `init` and `learn-from-diff`.

## What it reads

- `core/decisions.md` (DEC-01..05) and `project.md` from the Profile cache
- the ADR folder (`adr_prompt.folder`, default `docs/adr/`), read forward so superseded ADRs drop out; `--also` adds the system's IaC repo
- `adr_prompt.not_worthy` in `.toolkit/cache/settings.json`
- the Tool Catalogue entry when the decision is about a catalogue tool

## What it does and writes

- In chat: the decision, two to four options with pros and cons, a recommendation, then *write*, *skip once*, *not ADR-worthy here* (a reason is required) or *turn ADRs off*.
- `adr.mjs write -` (draft on stdin) → `docs/adr/NNNN-slug.md`; `--dry-run` prints the file for a Write-tool fallback where the shell can't write.
- `adr.mjs skip once <session> <covers…>` → `.toolkit/cache/adr/{session}.json`; `skip not-worthy "<reason>" <covers…>` → the project Profile's `settings.json` (and the settings cache).
- `adr.mjs next`, `current`, `covers <ecosystem:id>`, `check [range]` (edited or deleted ADRs, DEC-02; format gaps, DEC-03).
- Headless (`-p`, evals, CI): decides, writes the ADR itself with `claude` as author and says so; never invents author names.

## Example

"Add Polly for retries" → the ADR prompt with Polly, `Microsoft.Extensions.Http.Resilience` and a hand-written retry loop, before anything is installed.

## See also

- [`SKILL.md`](SKILL.md) and the script [`adr.mjs`](adr.mjs)
- [ADR prompt hook](../../hooks/README.md#adr-prompt)
- [`core/decisions.md`](../../profiles/default/core/decisions.md)
