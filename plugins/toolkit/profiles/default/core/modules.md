# Modules and system shapes (`MOD`)

Vocabulary: **Module**, **Feature Slice**, **Common**, **Contracts**, **Framework Library**, **Host**, **Extractable** (see `GLOSSARY.md`).

## Shapes

### MOD-01 Four system shapes
Tier: Default
The toolkit knows four shapes: (1) **small workload** (function, background worker, CLI tool; no more structure than the code needs); (2) **single-project service** (one Host with Feature Slices + `Common`, one database context, usually an HTTP API); (3) **modular monolith** (Hosts composing Modules); (4) **microservices**, reached only by extracting Modules (MOD-05). Every other principle applies to all shapes.
Why: forcing a modular monolith on a small tool adds ceremony with no payoff; one vocabulary lets a shape grow into the next without rewrites.
Check: Reviewer (Advisor's stated shape vs. the code).
Source: 08

### MOD-02 The number of capabilities with their own data decides the shape
Tier: Default
One business capability with its own data → single-project service; two or more → modular monolith. Supporting signals for going simpler: short-lived tool or integration, mostly CRUD, no expectation of splitting parts out.
Why: the capability count is the one signal that predicts whether boundaries will pay off.
Check: Reviewer.
Source: 08

### MOD-03 State the shape and wait
Tier: Rule
For a new request of unclear size, the Advisor states the shape and the signal behind it in one line and waits for the user's confirmation before anything is scaffolded.
Why: a silent modular-monolith default is exactly the overkill MOD-01 exists to prevent.
Check: Reviewer (process).
Source: 08

### MOD-04 Existing codebases keep their shape
Tier: Rule
Scan an existing codebase and follow its shape; never propose restructuring unprompted. Exception: a single-project service that has visibly grown a second capability gets **one** suggestion.
Why: unprompted restructuring is noise; the user owns the shape of their system.
Check: Reviewer.
Source: 08

### MOD-05 Microservices only by extraction, on instruction
Tier: Rule
Microservices are never proposed as a starting shape; greenfield only when the user explicitly asks. Modules are extracted when the user says so (all, or named ones). The agent first presents a checklist and waits: new Host; own database; broker transport (separate databases require one); remote endpoints onto the Module's public API; a remote client implementation in each caller; deployment manifests and infrastructure; tests. Module code doesn't change. Extracted services stay in the same repo; a repo per service only when the user asks (*Default*).
Why: extraction is cheap when Modules are extractable (MOD-14), so there is no reason to pay distributed-system costs up front.
Check: Reviewer (`/toolkit-dotnet:extract-module` presents the checklist).
Source: 08

### MOD-06 A single-project service always has Contracts
Tier: Rule
A single-project service gets a `.Contracts` project or package holding its request/response models (and its published events when it exchanges messages with other systems). It uses the same slice layout as a Module, so it can become one later without rewriting slices (*Default*). It uses the MessageBus only when it exchanges messages with other systems, then with a broker transport (*Default*).
Why: callers depend on a stable contract from day one, and a later move into a modular monolith is a rename, not a rewrite.
Check: Reviewer.
Source: 08

## Boundaries

### MOD-07 A Module is a business capability
Tier: Rule
Draw a Module around a business capability (e.g. Ordering, Catalog), never around a technical layer. A domain type is never named after its own Module (qualify it, e.g. `CustomerBasket` in Basket; *Preference*).
Why: capabilities change together and can be extracted together; layers can't.
Check: Reviewer (judgment list).
Source: 04, 11

### MOD-08 Only Contracts cross Module boundaries
Tier: Rule
Other Modules reference only a Module's Contracts: never its internals, schema or database tables. An optional `Abstractions` part holds ports the Module needs; only the Host and tests reference it.
Why: everything else may change freely; the contract is the only promise.
Check: architecture tests (stack tool, e.g. ArchUnitNET, go-arch-lint) generated per Module.
Source: 04, 10

### MOD-09 Contracts are versioned
Tier: Rule
Every contract type carries a `V{n}` version. A breaking change adds `V2` alongside `V1`; `V1` is removed when nothing consumes it. Additive changes keep the version.
Why: consumers move at their own pace, which is what makes Modules independently changeable and extractable.
Check: Reviewer; architecture tests where the stack can express it.
Source: 04, 09

### MOD-10 Contracts hold shapes, each side holds its own types
Tier: Rule
Contracts declare the shape of events, commands, request/response models and the Module's public API. Every Module that uses a contract declares its own implementation of it; there are no shared implementations and no generated ones. The stack Profile names the form (interfaces in .NET, wire-name constants + own structs in Go).
Why: a shared implementation is a shared kernel in disguise and couples both sides' release cycles.
Check: Reviewer; architecture tests.
Source: 04, 09, 32

### MOD-11 Own data per Module
Tier: Rule
Each Module owns its database context and its schema; no foreign keys, joins or shared tables across Modules. Whether Modules share a physical database is a deployment decision.
Why: shared tables are the hardest coupling to undo at extraction time.
Check: architecture tests; Reviewer.
Source: 04

## Inside a Module

### MOD-12 Feature Slices, Common, pattern-named folders
Tier: Default
Organise code into Feature Slices named after the capability (e.g. `GetProductDetails`). Code moves to `Common` only when a **second** slice needs it. Inside slices and `Common`, folders or files are named after the **pattern** the code implements (Repositories, Specifications, Consumers, Mappings, …; an open set); non-executable constants in `Constants`/`Enums`, plain data in `Models`, code that fits no pattern in `Services`. The stack Profile names the exact form.
Why: a reader finds code by capability first and by pattern second; the folder names say what the code is.
Check: Reviewer.
Source: 04

### MOD-13 One layout across the whole solution
Tier: Rule
Whatever layout is used (e.g. where endpoints live), it is consistent across the whole solution.
Why: consistency is what lets humans and agents navigate by convention.
Check: Reviewer.
Source: 04

### MOD-14 Every Module stays extractable
Tier: Rule
A Module is extractable when moving it to its own Host takes only (1) a new Host, (2) its own database, (3) remote adapters replacing in-process contract implementations (remote endpoints onto the owner's public API implementation, a remote client implementing the same interface in each caller, a broker transport for the MessageBus), with no change to feature or domain code.
Why: extractability is the reason for the modular monolith; it keeps microservices a cheap later option instead of an up-front cost.
Check: Reviewer checks every Module against the three steps.
Source: 04, 10

### MOD-15 Registration through one pair of entry points per Module
Tier: Rule
Each Module exposes exactly one service-registration entry point and one endpoint/route-registration entry point (the stack Profile names them); each slice has its own internal pair, called by the Module's. A Host composes Modules only through these.
Why: one seam per Module makes composing, testing and extracting a Module a one-line change in the Host.
Check: Reviewer; architecture tests.
Source: 04, 11

## Sharing

### MOD-16 Duplication over sharing between Modules
Tier: Default
Prefer duplicating code between Modules over sharing it; there is no shared kernel. Who-is-calling (`Caller`) is duplicated per Module too.
Why: sharing couples Modules and breaks extractability; duplication is cheap to remove later, coupling isn't.
Check: Reviewer.
Source: 04, 11

### MOD-17 Suggest extraction at about three copies
Tier: Default
When roughly the same logic appears about **three** times (within a repo or across repos, pipeline templates included), suggest extracting it. Only suggest: the user decides; never extract on your own.
Why: two copies may still diverge; by the third, the shape is known and the drift cost is real.
Check: Reviewer (suggestion only).
Source: 04, 32, 30 Q1

### MOD-18 Framework Libraries are the one exception to duplication
Tier: Rule
A Framework Library (e.g. a home-grown MessageBus, Results, Guards, Specifications, Hal) lives outside every Module, references no Module, and may be used by all of them. It is written to be reusable in other systems (*Preference*). It gets a separate contracts part only when something must depend on its types without its implementation. It grows on need: a decided feature is built when a slice needs it (*Default*).
Why: capability-agnostic infrastructure carries no business coupling, so sharing it doesn't harm extractability.
Check: architecture tests (no Module references).
Source: 04, 11
