# Feature flags (`FLG`)

### FLG-01 New features and breaking changes go behind a flag
Tier: Default
New features **and any breaking change** go behind a Feature Flag. A feature is new or changed behaviour a caller or user can see (new endpoint, Feature Slice or page; changed response or flow). Bug fixes, refactors, internal changes, infra and contract-only changes aren't flagged. The flag lands with the feature's first commit, so unfinished work ships to `main` (DLV-01).
Why: trunk-based delivery needs a way to ship code before exposing it.
Check: Reviewer.
Source: 33

### FLG-02 Breaking changes: version, then flag the exposure
Tier: Default
HTTP APIs still get a new version (API-02) and contracts a new `V{n}` (MOD-09); the flag decides when the new one is exposed, and the old one stays until the flag is removed. Non-contract breaking changes (behaviour, data shape) branch on the flag.
Why: versioning protects consumers; the flag controls timing.
Check: Reviewer.
Source: 33

### FLG-03 Flags are always off by default
Tier: Rule
A flag is off in base configuration, on in the dev environment, and switched on elsewhere by a configuration commit that goes through the confirmation step (DLV-01).
Why: a missing or broken configuration hides the feature instead of exposing it.
Check: Reviewer flags a flag defaulting to on.
Source: 33

### FLG-04 Flag source: the app's configuration unless chosen otherwise
Tier: Default
Flags come from the app's own configuration (config files, environment variables, the environment's ConfigMap) by default. An external provider (e.g. Azure App Configuration) only when the project chooses one; the choice is a project Profile answer (asked by `/toolkit:init`, or found by the scan and kept); infrastructure for it only then. No vendor assumed.
Why: no extra moving part until a project needs one.
Check: Reviewer.
Source: 33, 30 Q2

### FLG-05 Naming and placement
Tier: Default
A flag is named `{Module}.{Feature}` (e.g. `Ordering.ExpressCheckout`), declared as a constant in the Module's `Common`, never in Contracts. A new endpoint is gated at the endpoint (off → 404, as if it doesn't exist); changed behaviour branches in the handler; never inside domain objects.
Why: the flag stays at the edge of the feature and is easy to find and remove.
Check: Reviewer flags a flag checked in a domain object or declared in Contracts.
Source: 33

### FLG-06 Every flag has a removal note
Tier: Default
Every flag declaration carries `// Remove when: …`; the flag is removed once it is on in every environment.
Why: flags are temporary; without a note they become permanent branches.
Check: Reviewer flags a flag without a note.
Source: 33

### FLG-07 Tests per flag state
Tier: Default
While a flag lives, the new behaviour's acceptance tests run with it on and the old behaviour's with it off, through an in-memory flag source in the test host; no test covers both states. The off tests go with the flag.
Why: both paths are pinned until one is deleted.
Check: Reviewer.
Source: 33
