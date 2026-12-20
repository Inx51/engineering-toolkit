# Resume session `toolkit:resume-session`

The counterpart of [`toolkit:save-session`](../save-session/README.md): continues from the handover file instead of starting cold.

## How it starts

By its description when you want to resume or pick up where you left off, or `/toolkit:resume-session [branch]`.

## What it does

Reads `.toolkit/state/{branch}.md` (else the newest file, asking when its branch differs), checks it against `git` (moved HEAD, changed working tree, age), summarises in about five lines, and offers the first next step. The repo wins over the file when they disagree. The file is left in place.

## With nothing saved

Says so in one line and does what any new session does: looks at the branch, status and recent commits, mentions anything unfinished and asks what to work on.

## See also

[`SKILL.md`](SKILL.md) · [`save-session`](../save-session/README.md)
