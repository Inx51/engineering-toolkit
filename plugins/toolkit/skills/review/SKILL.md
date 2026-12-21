---
name: review
description: Reviews changes against the repo's Profiles. Use with /toolkit:review [path|ref].
disable-model-invocation: true
argument-hint: "[path|ref]"
---

# Review

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

## 1. The target

Work in the repo under review: the repo holding the cwd, or at a workspace root the repo holding the given path (ask which repo when that is unclear). From that repo's root run:

`node "${CLAUDE_SKILL_DIR}/review.mjs" target $ARGUMENTS`

It prints the target (a `diff` command with its `base`, or `paths`), the last reviewed commit and `reminder`. Default target: on `main`, the unpushed commits plus uncommitted changes, else the last commit; on a branch, everything since its merge-base with `main`. An argument (a ref or a path) overrides it.

## 2. The push reminder, once

When `reminder` is `ask`, ask the user once whether a `git push` should name the commits not yet reviewed (off unless they say yes). Record the answer with `node "${CLAUDE_SKILL_DIR}/review.mjs" reminder on` or `… reminder off`.

## 3. The review

Run the ADR check over the same target: `node "${CLAUDE_SKILL_DIR}/../adr/adr.mjs" check <range>`, where the range is the target's `base` when `uncommitted` is true and `<base>..HEAD` otherwise (no range for a `paths` target). Start the `toolkit:reviewer` agent. Give it the repo root, the target JSON and the ADR check's `findings`. Then show its findings grouped by tier, as it reported them: **Must fix**, **Fix or state the reason**, **Nits**.

Relay, don't re-review. Show each finding in the tier and with the principle ID the reviewer gave. Never add a finding the reviewer didn't report: a principle it skipped was skipped on purpose (for example because a tool is meant to enforce it). If you disagree with a finding or with something it skipped, say so in one line after the findings and leave the tiers as they are.

## 4. After the findings

- Offer to fix the findings the user picks. You fix them in this session, test-first (the `testing` skill's loop); the reviewer never edits.
- When the user dismisses a finding with a reason, suggest `/toolkit:learn-from-diff` so the Profile can record it.
- When the review is finished, whatever happened to the findings, run `node "${CLAUDE_SKILL_DIR}/review.mjs" done`.
