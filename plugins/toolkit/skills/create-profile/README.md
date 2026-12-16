# Create a Profile `/toolkit:create-profile`

Creates a shared Profile (personal, team or customer) that sits between the Default Profiles and a repo's project Profile, so principles can be shared by several repos without changing the defaults.

## How it starts

Slash only: `/toolkit:create-profile`.

## What it reads

- name, ID prefix and location from the user
- the prefixes already used by the Default Profiles and the listed Profiles (a used prefix is refused)
- the workspace scan, for defaults to the system-wide questions

## What it does and writes

- Shown first, then on a yes: `profile.json`, `PROFILE.md`, an empty `settings.json`, the system-wide answers, and the entry in `.toolkit/profiles.json` (after `default`, before the project Profile).
- Commits in the Profile's own repo.

## Example

`/toolkit:create-profile` → asks the name, the prefix (e.g. `ACME`) and where it lives, then shows the files.

## See also

- [`SKILL.md`](SKILL.md) and the script [`create-profile.mjs`](create-profile.mjs)
- [How Profiles work](../../profiles/default/README.md)
- [Learn from a diff](../learn-from-diff/README.md)
