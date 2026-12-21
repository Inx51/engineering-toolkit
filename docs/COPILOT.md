# Using the toolkit with GitHub Copilot

One source, two hosts. The skills, Profiles, catalogue and hook logic are shared; only the edges differ.

## Install (Copilot CLI)

```
copilot plugin marketplace add Inx51/engineering-toolkit
copilot plugin install toolkit@engineering-toolkit
copilot plugin install toolkit-dotnet@engineering-toolkit   # the stacks you use
```

Copilot CLI reads this repo's `.claude-plugin/marketplace.json`, and each plugin's `.claude-plugin/plugin.json`. The `toolkit` plugin also has `.plugin/plugin.json`, which Copilot checks first and which points at `copilot/hooks.json`; Claude Code ignores it.

## What is shared

| Part | How both hosts use it |
|---|---|
| Skills (`skills/*/SKILL.md`) | Same folders; Copilot discovers `skills/NAME/SKILL.md` in a plugin |
| Profiles, Tool Catalogue, scripts | Plain data and Node; no host dependency |
| Hook logic (`hooks/lib/`) | Reads Claude-shaped events and returns Claude-shaped output |

## What differs, and where it lives

- `hooks/lib/host.mjs`: with `TOOLKIT_HOST=copilot` it maps Copilot's `tool_result.text_result_for_llm` to `tool_response`, and flattens `hookSpecificOutput` into the top-level `permissionDecision` / `additionalContext` fields Copilot reads.
- `copilot/hooks.json` is **generated** from `hooks/hooks.json` by `node scripts/build-copilot.mjs` (version 1, flat entries, `TOOLKIT_HOST=copilot`, `${PLUGIN_ROOT}`). A test fails when it is stale: edit `hooks/hooks.json`, run the script, commit both.
- Skills that use `${CLAUDE_SKILL_DIR}` say what it means for hosts that leave it unreplaced.

## Not covered

- **Copilot cloud agent** loads only `.github/hooks/*.json` from the repo and no plugins, so the toolkit's hooks and skills do not run there.
- Slash names: `/toolkit:adr` is Claude Code's plugin namespacing; in Copilot, skills are invoked by name or by description.

## Verify on your machine (not confirmed from the docs alone)

1. `${PLUGIN_ROOT}` expands inside a hook `bash` command. Every generated command ends in `|| true`, so if it does not (or Node is missing) the hooks do nothing instead of Copilot denying every tool call; the gates are then silently off. Check by denying a write (item 2). If they are off, the one constant to change is in `scripts/build-copilot.mjs`.
2. A denied write (`Write` to a production file with no test run) is blocked and shows the TDD gate's reason.
3. `SessionStart` injects the Profile index (`additionalContext`), and `.toolkit/cache/` appears in the repo.
4. A skill that runs a script (`/adr list`, `review`) finds it: the model resolves the skill folder from the note.
5. `agents/reviewer.md` loads as an agent, and its `tools:` line (Read, Grep, Glob, Bash) maps to Copilot's tools.
6. `$ARGUMENTS` in `skills/review/SKILL.md` is substituted, or the model reads the arguments from the request.
