---
name: learn-from-diff
description: "Learns principles from a commit: asks why per change theme and updates Profiles. Use with /toolkit:learn-from-diff [ref|range]."
disable-model-invocation: true
argument-hint: "[ref|range]"
---

# Learn from a diff

`${CLAUDE_SKILL_DIR}` is this skill's own folder (the one holding this SKILL.md); where a host leaves it unreplaced, use that folder's path.

Turns the reasons behind a commit into Profile principles. It asks, it never guesses: an inferred principle is never recorded without the user's answer (*Rule*).

`learn` below means `node "${CLAUDE_SKILL_DIR}/learn.mjs"`; each command prints JSON.

## 1. The changes

Run `learn changes <repo> $ARGUMENTS` (no argument: the last commit; a ref: that commit; `a..b`: the range). It returns the `range`, the `kept` files and the `skipped` ones (lock files, generated code, formatting only). Nothing kept: say "nothing to learn" with the skipped reasons, and stop.

Read the kept files' diff (`git diff <range> -- <files>`) and the Profile cache (`.toolkit/cache/profile/`: `index.md`, then the areas the diff touches). Drop changes that already follow a cached principle: they teach nothing new (say which, with the ID). Group the rest into **themes**: one decision behind several hunks is one theme (e.g. "repository methods renamed to intent names").

## 2. Where answers go

Run `learn targets <repo> --default-clone "${user_config.default_profile_clone}"`, adding `--clone <git url>=<dir>` for each shared Profile the user has a local clone of (ask for the path when a git Profile is listed). Each target says whether it is `editable` and, if not, why. The default target is the most specific editable Profile (last in the list); a theme that generalises beyond this repo goes to a shared Profile or `default`, and the user says which. Never edit a Profile that isn't editable here: say why (its `reason`) and record the answer in the log of the most specific editable one, marked for that Profile.

Before asking anything, run `learn log <target dir> <range>`: themes answered already are not asked again; say "resuming after N answered themes" and continue at the next one.

## 3. One theme at a time

Per theme, state your guess in one line, citing the closest principle ID, and ask with a recommended answer. The outcomes:

- **New principle**: proposed tier *Rule* when the answer says always/never, else *Default*; ID from `learn next-id <dir> <PREFIX>`.
- **Amend an ID**: wording, tier, or an exception. A principle from another Profile is amended with `Overrides {ID}: …` in the target Profile, never in its owner's file (unless the target *is* the owner).
- **Retire an ID**: `Retires {ID}: reason` in the target Profile, never a deletion.
- **Project decision → ADR**: it holds only for this project and is ADR-worthy (DEC-01): hand it to `toolkit:adr`, which writes the ADR into this repo; nothing goes into a Profile. It doesn't count toward the one-off rule below.
- **One-off**: nothing changes. If the log already holds two one-offs on the same theme, this is the third: propose a principle.
- **The toolkit broke a principle**: the generated code was wrong; name the skill or template that produced it and fix that, not the Profile.

Write each answer to the log **as soon as it is given** (*Rule*), before the next question: write `{ "range", "theme", "outcome", "answer" }` to a temporary file and run `learn log-add <target dir> <file>`.

## 4. Edit and commit

After the last theme, show every Profile edit as a diff, in the Profile's format:

```
### {ID} {Title}
Tier: Rule|Default|Preference
{the principle}
Why: {the user's reason}
Check: {tool, Reviewer or both}
Source: learn-from-diff {range}
```

Area files are `{stack}/{area}.md` (e.g. `dotnet/web.md`), `PROFILE.md` when the principle has no stack. Apply only on an explicit yes, then commit in that Profile's repo with the range in the message (*Rule*): `Learn from {range}: {themes}`. The learning log is committed with it. Edits to `default` are commits in the toolkit clone; the user releases them.

## Explaining a choice

Cite the principle ID and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
