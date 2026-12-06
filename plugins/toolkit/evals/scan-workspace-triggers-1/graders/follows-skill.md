---
type: llm
weight: 1
---

A typed slash command loads the skill without a Skill tool call, so this case is judged on the reply.

Passes when the reply shows the agent working through the toolkit's scan-workspace skill: it looks for the workspace root or the repos to scan, names the scan script, `scan.json`, `workspace.md` or the systems files, or explains which of those steps it could not carry out here. Fails when the reply is a generic answer that makes no attempt at a workspace scan.
