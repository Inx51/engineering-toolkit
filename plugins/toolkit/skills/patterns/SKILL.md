---
name: patterns
description: "Code-level design: repositories, specifications, error results vs exceptions, options/config, mapping, dependencies, method and class size, complexity, construction. Use when writing or restructuring domain or application code, choosing how to model an error, or a method feels too big."
---

# Patterns

## Before acting

Read these files from the Profile cache of the repo holding the files you work on, `.toolkit/cache/profile/` at that repo's root (at a workspace root each repo has its own cache; a change spanning repos is judged per file, under each file's repo):

- `core/patterns.md`, `core/structure.md`, `core/general.md`
- `project.md` (this repo's and its system's answers)

Each file holds every listed Profile's part, in reading order; on the same topic the later part wins. No cache folder means the Profile loader has not run in this repo: tell the user that starting a new session builds it, and stop.

## How to

- **A method or class too big**: measure it against the STR limits first, then split along intent (stepdown: the top method reads as a list of named steps), not along line counts.
- **An error**: decide expected failure or bug before writing it (PAT-07); an expected failure gets a named error value the caller can map.
- **Data access**: add an intent-named method to the aggregate's existing repository rather than a new repository or a generic query.
- The stack's own way of doing each (types, libraries, analyzers) is in its stack cache file, e.g. `dotnet/code.md`; read it when the code is in that stack.

## Explaining a choice

Cite the principle ID (e.g. `PAT-07`) and the Profile its part came from. When two instructions conflict, or it is unclear which applies, ask the user before acting.
