---
name: save-session
description: "Saves where the session stands to disk so a later session can pick it up: goal, what is done, what is in progress, next steps, open questions and the git state. Use when the user is ending the session (going to bed, leaving, switching device) or asks to save state or a handover; or with /toolkit:save-session."
argument-hint: "[note]"
disable-model-invocation: false
---

# Save session

Writes one handover file for the current branch so `toolkit:resume-session` can continue without the chat. The file is for the next session to read, so it states facts and next steps, not a story.

## Where

`.toolkit/state/{branch}.md` in the repo root, with `/` in the branch name replaced by `-` (detached HEAD: `detached-{short sha}`). The folder is tracked in git on purpose: a cloud or mobile session's container is reclaimed when it ends, so only what is committed and pushed survives. Overwrite the file; it holds the latest state only.

## Gather first

Run, in the repo root: `git branch --show-current`, `git rev-parse --short HEAD`, `git status --short`, `git log --oneline -5` and `git diff --stat`. Add the TDD phase when `.toolkit/cache/tdd/{session}.json` exists (red, green or refactor). A `[note]` argument from the user goes in verbatim under *Note*.

## File format

```markdown
# Session state: {branch}
Saved: {ISO date and time} · HEAD {short sha} · {clean | N uncommitted files}

## Goal
{What this work is for, in one or two lines, in the user's words where possible.}

## Done
- {Finished and verified; name tests or commands when they back the claim.}

## In progress
- {What was mid-flight, with file paths and the exact point reached. Say what is red, broken or half-written.}

## Next steps
1. {The first thing to do on resume, concrete enough to start without asking.}
2. {…}

## Open questions and decisions
- {Waiting on the user, or decided and why. Cite ADR or principle IDs.}

## Uncommitted changes
{`git status --short` output, or "none".}

## Commands
- {How to run the tests, build or app, when they are not obvious.}

## Note
{The user's note, if any.}
```

Keep it under about 60 lines. Leave out empty sections except *Next steps*. Never write secrets, tokens or personal data into it.

## After writing

1. Say where the file is, and give the *Next steps* back in two or three lines.
2. Uncommitted work is not lost by this skill and is not committed by it. Say so when `git status` is not clean, and offer in one line to commit the state file (alone, on the current branch) and push it. In a cloud or mobile session the offer matters: without a push the file is gone with the container. Commit or push only after the user says yes; never push to a branch the session was not told to use.
3. Never end the session or stop work on your own; saving is the user's step toward leaving.
