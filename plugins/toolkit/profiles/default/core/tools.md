# Tools and enforcement (`TLS`)

The Tool Catalogue itself (which tools, per concern and stack) is in `SPEC.md`; these principles govern how tools are chosen and used.

### TLS-01 The bar a tool must meet
Tier: Rule
A tool qualifies only if it is free for any use (commercial included), costs nothing, needs no account or licence key, and lets the project's own code stay closed (copyleft is fine when the tool runs unmodified, e.g. Renovate AGPL, Opengrep LGPL); well used (wide adoption, a release in the last 12 months); safe (official source, pinned version + checksum or image digest, never a floating tag). Rule packs with use restrictions and anything needing a licence key are out. Tools a project already uses (e.g. SonarQube) are exempt and proposed only then; for hobby projects SonarQube is never proposed while a free tool meets the bar.
Why: no licence surprises, no abandoned tools, no supply-chain hijacks.
Check: Tool Catalogue review; Reviewer flags unpinned tools.
Source: 25, 26, 31

### TLS-02 Never ship binaries; never download without consent
Tier: Rule
The toolkit never ships binaries, in any form. It suggests tools with a reason, an official link and the pinned version; nothing is downloaded or installed without the user's consent, and vetting a tool is the user's call.
Why: the user stays in control of what runs on their machine.
Check: Reviewer (process); plugin contents.
Source: 25

### TLS-03 Stack-agnostic enforcement
Tier: Rule
No tooling built per stack (no own analyzer package, linter plugin, …). Allowed: off-the-shelf per-stack tools from the catalogue, our own rules in a cross-stack engine (Opengrep YAML, one folder per stack, derived from that stack's Profile, tested before shipping), and our own hook scripts.
Why: the toolkit must stay cheap to extend to the next stack.
Check: plugin contents.
Source: 25

### TLS-04 Where checks run
Tier: Default
Code rules live in the build (so IDE, CLI and CI agree), never only in a hook. Claude Code hooks give fast per-file feedback (e.g. Opengrep on a changed file) and enforce process gates (TDD gate, mutation gate, acceptance-test lock, secret scan). CI re-runs everything as the backstop.
Why: the same rule fails the same way everywhere.
Check: committed config; hooks.
Source: 25

### TLS-05 Committed config is the enforcement
Tier: Rule
Config templates ship in the plugins; `/toolkit:init` or the Scaffolder writes them into the repo, and the committed config is the enforcement. Each principle's Check names tool, rule ID and config file. A later Profile overriding a tool-enforced *Rule* changes the repo's config, with a comment naming the Profile and ID; Profile and config never silently disagree.
Why: one source of truth that tools, humans and the agent all read.
Check: Reviewer compares Profile overrides with config.
Source: 25

### TLS-06 The Reviewer skips what tools enforce
Tier: Default
The Reviewer drops every rule a tool enforces (the build fails first) and checks suppressions plus the judgment list: business-capability boundaries, clear intent over fewer lines, intent-named methods, error value vs exception, ignored results, member order, data-chain length, service locator use, the Advisor's shape, and the security section (SEC-13).
Why: the Reviewer's attention goes where only judgment helps.
Check: —
Source: 25

### TLS-07 A missing tool doesn't block, except the secret scanner
Tier: Default
When a hook's tool is missing, the hook lets the action through and the agent tells the user once per session with the catalogue's install hint; CI is the backstop. A missing secret scanner blocks `git commit`/`git push` until it is installed or the user approves.
Why: a missing linter is an inconvenience; a missed secret is an incident.
Check: hooks (their tests run in the plugin repo CI).
Source: 25

### TLS-08 Existing repos: enforce or defer per rule
Tier: Default
On an existing repo, `/toolkit:init` runs each chosen tool once and shows violations per rule. Rules with zero violations become errors directly; the rest are asked one by one: **enforce now** (fixed in their own commits) or **defer** (a project Profile override with a reason; the tool config lowered or excluded with a comment naming the Profile ID; the Reviewer stays silent). Re-run init or `/toolkit:learn-from-diff` to switch one on.
Why: adoption without a big-bang cleanup.
Check: committed config + project Profile.
Source: 25
