# Review `/toolkit:review`

Reviews a change against the repo's Profiles by starting the read-only [Reviewer agent](../../docs/reviewer-agent.md) and showing its findings by tier. It never runs unasked; the main session offers it in one line after a meaningful change.

## How it starts

Slash only: `/toolkit:review [path | ref]`.

## What it reads

- the target from `review.mjs target`: on `main` the unpushed commits plus uncommitted changes, else the last commit; on a branch everything since its merge-base with `main`; a ref or path overrides
- `.toolkit/cache/review.json` (last reviewed commit, the push-reminder choice)
- `adr.mjs check` over the same target, passed to the reviewer

## What it does and writes

- Asks once whether `git push` should remind about unreviewed commits (`review.mjs reminder on|off`).
- Shows the reviewer's findings as **Must fix** (Rule), **Fix or state the reason** (Default) and **Nits** (Preference), without adding or re-tiering any.
- Offers to fix the findings the user picks, test-first; a finding dismissed with a reason → suggests `/toolkit:learn-from-diff`.
- Records HEAD as reviewed when done (`review.mjs done`).

## Example

On `main` with two unpushed commits → reviews them, lists e.g. `SEC-12 (default/core) src/…/CancelOrderEndpoint.cs:12: no 403 test`, then records HEAD as reviewed.

## See also

- [`SKILL.md`](SKILL.md) and the script [`review.mjs`](review.mjs)
- [Reviewer agent](../../docs/reviewer-agent.md)
- [Push reminder hook](../../hooks/README.md#push-reminder)
