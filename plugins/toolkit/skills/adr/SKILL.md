---
name: adr
description: "Architecture decision records: raises an ADR before an ADR-worthy decision, writes it, lists the ADRs in force and records skips. Use before adding a dependency or a base image, or introducing a broker or transport, database, cache, external service, event sourcing, sagas, a system shape change, or an Overrides or Retires of a principle; or with /toolkit:adr."
argument-hint: "[decision | list]"
---

# ADRs

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

An ADR records one decision for this repo: the context, what was chosen over which alternatives, and why. Raise it **before** the install or the first line of the new pattern, the way the acceptance test comes before the code.

`adr` below means `node "${CLAUDE_SKILL_DIR}/adr.mjs"`, run in the repo the decision belongs to; each command prints JSON.

## Before acting

Read `core/decisions.md` from the repo's Profile cache (`.toolkit/cache/profile/`) and `project.md`. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

Run `adr current` (add `--also <repo>` for the system's IaC or platform repo when the workspace facts name one). A decision already covered needs nothing: an in-force ADR (`adr covers <ecosystem:id>` for a package; for a pattern, an ADR whose text decides it), a principle in the cache naming it, a Tool Catalogue `default`, or an `adr_prompt.not_worthy` entry in `.toolkit/cache/settings.json`. Say which covers it, citing the ADR or principle ID, and go on.

## Is it ADR-worthy?

DEC-01 lists what prompts and what never does. In short: a new dependency (runtime, dev, test, build; a new base image family; an external service or SaaS API; a non-default catalogue tool, where a `rejected` one's reason must be answered), new infrastructure (broker or transport, database, cache), a new approach (event sourcing, sagas, a shape against the MOD-02 signal, an extraction), an `Overrides` or `Retires`, and removing or replacing what an ADR covers (DEC-05). Never: version bumps, lockfile-only changes, a package from a family already in the manifest (e.g. `Microsoft.EntityFrameworkCore.Design` beside `Microsoft.EntityFrameworkCore`), IaC modules, pipeline actions, what a Scaffolder adds or a principle prescribes. Who picked the package makes no difference.

A question about ADRs ("what is an ADR?", "which ADRs do we have?") is answered; nothing is raised or written.

## The prompt

In chat, before acting:

1. The decision in one line, and the `covers` entries it would get (`nuget:Polly*`, `npm:@tanstack/*`, `image:<repository>`, `service:<name>`; a family with a trailing `*`). One ADR per decision, covering all its packages.
2. Two to four options, each with pros and cons. For a catalogue tool, the catalogue's `default` is one of them, pre-filled from its entry.
3. Your recommendation.
4. The choices: **write** the ADR, **skip once**, **not ADR-worthy here** (a reason is required), or **turn ADRs off**. Then wait.

| Choice | What you do |
|---|---|
| write | Fill the draft (below) from the conversation, write it with `adr write -`, show the file, then carry on with the change. The ADR is part of the change and can be edited until it is merged |
| skip once | `adr skip once ${CLAUDE_SESSION_ID} <covers>...`: no prompt for these for the rest of this session. The Reviewer still flags the change |
| not ADR-worthy here | `adr skip not-worthy "<reason>" <covers>...`: lasting, in the project Profile's `settings.json`; commit it with the change |
| turn ADRs off | Add `Retires DEC-01: <reason>` to the project Profile (`.toolkit/profile/PROFILE.md`); from the next session the hook and the Reviewer's ADR check are off |

When the ADR prompt hook asked before an install and the user approved it, offer this prompt right after the install, the same way.

**Headless** (`-p`, evals, CI, or the hook's `ask` came back as a denial): nobody can answer. Decide yourself, write the ADR with `claude` (or your subagent's name) in `authors`, say so in its Context, then retry the install. List the ADRs you wrote in your final answer.

## The draft

Pass the draft on stdin, so no temporary file is needed: `adr write - <<'JSON'` … `JSON`. If the repo can't be written from the shell (a read-only sandbox), run `adr write --dry-run -` instead and create the printed `path` with the printed `markdown` using the Write tool. Every list holds plain sentences, no item codes:

```json
{
  "title": "Use Polly for outgoing HTTP retries",
  "date": "YYYY-MM-DD",
  "authors": ["the people who decided, by name or role"],
  "tags": ["resilience"],
  "supersedes": ["ADR-0003"],
  "covers": ["nuget:Polly*"],
  "context": ["what forces the decision now"],
  "decision": ["the chosen option and why it beat the others"],
  "consequences": { "positive": ["…"], "negative": ["…"] },
  "alternatives": [{ "name": "Hand-written retry loop", "pros": ["…"], "cons": ["…"], "rejected": "why not" }],
  "implementationNotes": ["optional"],
  "references": ["optional: related ADRs, links"]
}
```

- `authors`: only people the user named. Never invent a name or a team; when none was given (headless, or the user gave none), `authors` is `["claude"]` (or your subagent's name), the Context says Claude drafted it, and your reply says so. The same goes for reasons the user didn't give: say in the Context and the reply that you inferred them.
- `tags`: reuse the tags the repo's ADRs already use (`adr current`) before inventing one.
- `supersedes`: whole ADRs only; leave it out when none. A decision that replaces an in-force one always supersedes it (DEC-05).
- `covers`: required for a dependency, image or service; leave it out for a pattern-only decision.
- An ADR overriding a principle also gets its project Profile line, citing it: `Overrides NET-62: … (ADR-0007)` (DEC-04). The line takes effect; the ADR records why.

## Append-only

A merged ADR is never edited or deleted, not even its status (DEC-02, *Rule*); the hook denies it. To change a decision, write a new ADR that lists the old one in `supersedes`. `adr check [range]` reports edited or deleted ADRs and format gaps in new ones.

## After writing

Look at the other repos of the workspace (workspace facts) for ADRs with the same decision (`adr current` in each, or `--also`). In ADRs of three repos: offer, once, to propose it as a principle through `/toolkit:learn-from-diff`. Never automatically.

## Listing

`/toolkit:adr list`, or a question about the current decisions: run `adr current` and show id, title and covers per ADR, newest last.
