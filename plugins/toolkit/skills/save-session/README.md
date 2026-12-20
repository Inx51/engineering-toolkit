# Save session `toolkit:save-session`

Writes a handover file so a session can end (bedtime, leaving, switching device) and be continued later by [`toolkit:resume-session`](../resume-session/README.md).

## How it starts

By its description when you say you are stopping or ask for a handover, or `/toolkit:save-session [note]`.

## What it reads

`git branch`, `HEAD`, `status`, `log` and `diff --stat`, the session's TDD phase when there is one, and the conversation.

## What it writes

`.toolkit/state/{branch}.md` (`/` in the branch name becomes `-`): goal, done, in progress, next steps, open questions, uncommitted changes, commands, your note. Overwritten on each save. The folder is tracked in git, because a cloud or mobile session's container is reclaimed when it ends: the skill offers to commit the file alone and push it, and does so only after you say yes.

## What it never does

Commit or push unasked, put secrets in the file, or end the session itself.

## See also

[`SKILL.md`](SKILL.md) · [`resume-session`](../resume-session/README.md)
