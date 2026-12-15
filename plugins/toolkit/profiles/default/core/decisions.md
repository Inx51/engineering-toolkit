# Decisions (`DEC`)

An **ADR** (architecture decision record) records one decision for one project: the context, what was chosen over which alternatives, and why. A principle holds across repos; an ADR binds only the repo it lives in. ADRs live in `docs/adr/` (or the project Profile's `adr_prompt.folder`), one flat folder per repo, files `NNNN-kebab-slug.md`. The `toolkit:adr` skill raises, writes and lists them.

### DEC-01 ADR-worthy decisions get an ADR
Tier: Default
A decision is ADR-worthy when it is hard to reverse, surprising without context, a real trade-off, and its reasons are not already recorded (a principle in the Effective Profile naming it, a Tool Catalogue `default`, or an in-force ADR covering it). A new dependency is presumed ADR-worthy: a runtime, dev, test or build package, a base image family, an external service or SaaS API, a non-default catalogue tool. So are new infrastructure (broker or transport, database, cache) and a new architectural approach (event sourcing, sagas, a shape against the MOD-02 signal, an extraction under MOD-05). Never: version bumps, transitive or lockfile-only changes, a package from a family already in use, IaC modules, pipeline actions, what a Scaffolder adds or a principle prescribes. Claude raises the ADR **before** installing or introducing it, like test-first: two to four options with pros and cons, a recommendation, then *write*, *skip once*, *not ADR-worthy here* (with a reason, recorded in `adr_prompt.not_worthy`) or *turn ADRs off* (`Retires DEC-01`). Headless, Claude decides, writes the ADR itself and says so.
Why: the reasons behind a choice are gone by the time someone asks; a principle can't hold them because they bind only this project.
Check: ADR prompt hook (`settings.json` `adr_prompt`); Reviewer flags an ADR-worthy change nothing covers.
Source: ADR map 01–08

### DEC-02 ADRs are append-only
Tier: Rule
A merged ADR is never edited or deleted, not even to mark its status. A later ADR replaces it by listing it in `supersedes`; the superseded one stays as history. Before merging, the ADR in the change can still be edited.
Why: the log is the history of what was decided when; rewriting it loses exactly what it is for.
Check: ADR prompt hook (denies editing a committed ADR); Reviewer.
Source: ADR map 01–08

### DEC-03 Every ADR follows the format
Tier: Default
Front matter `date`, `authors`, `tags`, `supersedes` (when any) and `covers` (`<ecosystem>:<id>`, a trailing `*` for a family; required for a dependency, image or service ADR). Then `# ADR-NNNN: <title>`, `## Context`, `## Decision`, `## Consequences` (`### Positive`, `### Negative`), `## Alternatives Considered` (at least one `### <Alternative>` with pros, cons and why it was rejected), optionally `## Implementation Notes` and `## References`. Plain bullets, no item codes; no `title`, `status` or `superseded_by` field.
Why: one shape lets the skill, the hook and the Reviewer work out which ADRs are in force and what they cover.
Check: Reviewer (runs `adr.mjs check`).
Source: ADR map 01–08

### DEC-04 Overrides and Retires cite their ADR
Tier: Default
An `Overrides` or `Retires` line in a project Profile cites the ADR that records why (`Overrides NET-62: … (ADR-0007)`) and is updated when a later ADR supersedes it. An ADR that overrides a principle has its Profile line: the line takes effect, the ADR enforces nothing.
Why: the Profile line changes behaviour; the ADR is where its reason is kept.
Check: Reviewer.
Source: ADR map 01–08

### DEC-05 Removing what an ADR covers supersedes it
Tier: Default
Removing or replacing a dependency, service or pattern an in-force ADR covers comes with a new ADR that supersedes it.
Why: otherwise the log claims a decision that no longer holds.
Check: Reviewer.
Source: ADR map 01–08
