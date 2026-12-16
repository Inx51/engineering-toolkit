# Learn from a diff `/toolkit:learn-from-diff`

Turns the reasons behind a commit into Profile principles. It asks, it never guesses: per theme of the change it states a guess and asks with a recommended answer, and nothing is recorded without the user's answer.

## How it starts

Slash only: `/toolkit:learn-from-diff [ref | range]` (default: the last commit).

## What it reads

- the change (`learn.mjs changes`: lock, generated and formatting-only files are skipped)
- the Profile cache, to drop changes that already follow a principle
- the repo's Profile list and which Profiles can be edited here (`learn.mjs targets`)
- each target Profile's `learning-log.md`, so a new run resumes after the answered themes

## What it does and writes

- Outcomes per theme: a new principle, an amended one (`Overrides`), a retired one (`Retires`, never a deletion), a one-off, a project decision (handed to `toolkit:adr`), or a fix to the toolkit skill that generated the code.
- Each answer goes to the learning log as soon as it is given (`learn.mjs log-add`).
- Profile edits are shown as a diff and committed in that Profile's repo only on a yes. The Default Profiles are edited only in a local toolkit clone (`userConfig.default_profile_clone`).

## Example

`/toolkit:learn-from-diff HEAD` → the repository rename is skipped (PAT-04 covers it); one question about using `TimeProvider` instead of `DateTime.UtcNow`.

## See also

- [`SKILL.md`](SKILL.md) and the script [`learn.mjs`](learn.mjs)
- [Create a Profile](../create-profile/README.md)
- [Default Profiles](../../profiles/default/README.md)
