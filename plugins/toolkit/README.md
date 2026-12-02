# toolkit

Language-neutral core: Profiles and their loader, knowledge skills, advisor, reviewer, workflow commands and process hooks.

Part of the `engineering-toolkit` marketplace; see `docs/SPEC.md` in the toolkit repo for the full spec.

## Components

Every skill, agent, slash command and hook in this plugin. Rows are added as components are built.

| Component | Kind | Starts | Inputs | Writes | Example |
|---|---|---|---|---|---|
| Profile loader (`hooks/load-profiles.mjs`) | `SessionStart` hook | Every session start, resume, `/clear` and compaction | `.toolkit/profiles.json` (none → `default`); the Default group in `profiles/default/`; `path` and `git` Profiles; `enabledPlugins` in local, project and user settings; the installed commit from `~/.claude/plugins/installed_plugins.json` | Per repo: `.toolkit/cache/profile/` (one file per stack and area, `project.md`, `index.md`), `.toolkit/cache/settings.json`, `.toolkit/cache/profiles/{hash}/` (git clones), `.toolkit/cache/.gitignore`. Injects each repo's `index.md`; problems become `Warning:` lines, never a failed session | A .NET repo listing `default` and its project Profile: the session starts with the Profile list and every principle ID per cache file |
