---
name: resume-session
description: "Picks up where a saved session stopped: reads the handover file `toolkit:save-session` wrote, checks it against the git state and proposes the next step. With no saved state it falls back to the usual start: look at the repo and ask what to work on. Use at the start of a session when the user wants to resume, continue or pick up where they left off; or with /toolkit:resume-session."
argument-hint: "[branch]"
---

# Resume session

The counterpart of `toolkit:save-session`. It reads the handover, checks it is still true, and continues from its *Next steps*. It never invents state.

## Find the state

1. `.toolkit/state/{branch}.md` for the current branch (`/` in the name becomes `-`), or for the `[branch]` argument.
2. Not there: the most recently saved file in `.toolkit/state/`, naming its branch and date and asking before using it when the branch differs from the current one.
3. No folder or no files: **there is nothing to resume.** Say so in one line and use the defaults below.

## Check it against the repo

Run `git branch --show-current`, `git rev-parse --short HEAD`, `git status --short` and `git log --oneline -5`. Compare with the file's HEAD and *Uncommitted changes*:

- Same HEAD, same changes: the state is current.
- HEAD moved (commits since the save, or a pull): list the new commits and say which *Next steps* they may already cover.
- Uncommitted changes differ from the file: say what is new or missing; trust the repo over the file.
- Saved more than a few days ago: say how old it is.

Do not replay the whole file. If the plugin or a hook changed since the save, the session start already printed what loaded; nothing here needs redoing.

## Continue

1. Summarise in about five lines: the goal, what is done, what was in progress, and the first next step.
2. Name any mismatch from the check, and any *Open questions* still waiting on the user.
3. Offer to start with the first next step and wait for a yes. If the saved TDD phase was red or green, say that the gate keeps its own state per session, so the first production write after resuming still needs a failing test run in this session.
4. Leave the state file as it is. The next `toolkit:save-session` overwrites it; delete it only when the user asks.

## Defaults when nothing is saved

Same start as any fresh session: read `git status`, the branch and the last few commits, mention anything unfinished you can see (uncommitted changes, a failing test run, a TODO the user named), and ask what to work on. No file is created.
