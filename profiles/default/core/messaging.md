# Communication between Modules (`MSG`)

Modules talk only through another Module's Contracts (MOD-08): **sync reads** through its public API, **state changes** asynchronously through the MessageBus Framework Library. There is no mediator, inside a Module or between Modules.

## Sync: the Module public API

### MSG-01 One public API per Module, for reads only
Tier: Rule
Each Module's Contracts hold one public API interface (the Module's *service*), implemented inside the Module and registered by its registration entry point, so any Host that adds the Module makes it available to the others. It is for **reads only**; state changes in another Module go through Bus commands or events.
Why: after extraction an HTTP write has no outbox, retries or duplicate detection; reads survive the move unchanged.
Check: Reviewer; architecture tests (no write methods is judgment).
Source: 10

### MSG-02 Public API calls can fail like remote calls
Tier: Rule
Public API methods are async, take a cancellation token and return an explicit success-or-error value (stack form: `Result<T>` in .NET, `(T, error)` in Go). Network failures and timeouts become errors, not exceptions. Signatures use only Contracts and standard-library types. A breaking change adds a `V2` interface registered alongside `V1` until callers have moved.
Why: the in-process and remote implementations must be interchangeable without changing callers.
Check: Reviewer.
Source: 10, 32

### MSG-03 Coarse-grained public API methods
Tier: Default
Offer batch variants (e.g. get users by a list of ids) so loops don't turn into N remote calls after extraction.
Why: chatty in-process calls become slow remote calls.
Check: Reviewer.
Source: 10

### MSG-04 Remote implementations are written at extraction
Tier: Default
At extraction the owner maps remote endpoints (under `/internal/v{n}/`, API-11) onto its implementation; each calling Module writes its own remote client implementing the same interface, deserialising into its own types; its Host registers that instead of the owner's Module. Callers don't change.
Why: keeps MOD-14 true.
Check: Reviewer.
Source: 10, 18

### MSG-05 Missing registrations fail at startup
Tier: Default
Hosts validate the dependency graph at startup, so a Module whose dependencies aren't registered fails before serving.
Why: a missing public API registration must not surface as a runtime error in production.
Check: stack Profile (e.g. `ValidateOnBuild`, `fx.ValidateApp` test).
Source: 10, 32

## Reading another Module's data

### MSG-06 Local read copies for frequent reads
Tier: Default
Data read on most requests in a slice is kept as a **local read copy** built from the owner's events; occasional reads use the public API. When the copy isn't there yet (e.g. just registered), fall back to a public API call. A new consumer is backfilled by sending the owner a republish command (e.g. `IRepublish{X}V1`), which republishes snapshot events.
Why: avoids runtime coupling on hot paths while staying correct during eventual consistency.
Check: Reviewer.
Source: 10

## Async: the MessageBus

### MSG-07 Event-Carried State Transfer with versions
Tier: Rule
Events and commands carry the data their consumers need. A state-carrying event is the entity's **full public snapshot** with an entity `Version`; consumers ignore a version older than their copy's. If something is still missing, the consumer fails and the normal retry handles it.
Why: consumers never call back to the producer, and snapshots make ordering mostly irrelevant.
Check: Reviewer.
Source: 10

### MSG-08 Publish through the outbox, in the slice's transaction
Tier: Rule
Producers publish events and send commands through the Module's outbox, committed by the slice's own save in the same transaction. No automatic harvesting of domain events. Messages are dispatched by a background dispatcher, never inline in the request.
Why: the state change and its message commit or fail together; nothing is lost or sent twice from the producer side.
Check: Reviewer.
Source: 10

### MSG-09 Events in the producer's Contracts, commands in the receiver's
Tier: Rule
Events live in the producer's Contracts, commands in the **receiver's**. A command has exactly one consumer (the framework enforces it). There is no request/response over the Bus: if a sender needs a command's outcome, the receiver publishes an event (e.g. `PaymentCaptured` / `PaymentFailed`).
Why: ownership follows who defines the meaning; request/response over a queue reintroduces temporal coupling.
Check: framework (single consumer); Reviewer.
Source: 10

### MSG-10 Durable outbox and inbox per Module
Tier: Default
Outbox and inbox live in the database, in each Module's schema. The dispatcher copies each outbox row into every subscribing Module's inbox, woken after commit and backed by polling (5 s, configurable). The outbox row stores message id (time-ordered UUID), contract type, JSON payload, occurred-at, W3C `traceparent`, correlation id, dispatched-at, lock, sequence and ordering key. SQL Server/Azure SQL by default; PostgreSQL when the project uses it. Cleanup after 7 days; dead letters kept until handled.
Why: no broker is needed for a modular monolith, and the design maps onto a broker later.
Check: Reviewer.
Source: 10

### MSG-11 Consumers run in their own transaction and own types
Tier: Rule
A consumer handles one contract, returns success or a failure, and is registered in its slice's registration. The framework opens the transaction on the consumer Module's database context, marks the inbox row and commits; the consumer may publish or send further messages. The payload is deserialised into the consumer's own type; the contract name (with version) is the type name on the wire.
Why: each Module stays the only writer of its schema, and consumers stay independent of the producer's types.
Check: Reviewer.
Source: 10

### MSG-12 At-least-once, with duplicates handled by the framework
Tier: Rule
Delivery is at-least-once. `(MessageId, Consumer)` is unique; a duplicate is skipped with a debug log and a counter; no opt-out.
Why: idempotency is guaranteed once, in the framework, instead of in every consumer.
Check: framework tests.
Source: 10

### MSG-13 Retries, dead letters and replay
Tier: Default
An unexpected error → retry with exponential backoff and jitter (`Full` by default, `None` possible), at most 5 attempts (configurable), then dead-lettered with the error. A failure the consumer reports as permanent (a failed `Result` in .NET, `Permanent(err)` in Go, a recovered panic) → dead-lettered immediately. Dead letters are logged, counted in a metric and mark the health check degraded. Replay = reset the row.
Why: transient faults heal themselves; permanent ones need a human and must be visible.
Check: framework tests; Reviewer.
Source: 10, 32

### MSG-14 Ordering is opt-in
Tier: Default
The producer passes an ordering key and the consumer opts in; delivery per key is then strict (a failing or dead-lettered message blocks later ones with the same key). Not needed for ECST snapshots, which the `Version` check covers.
Why: strict ordering costs throughput and availability, so only where it matters.
Check: Reviewer.
Source: 10

### MSG-15 Transports behind a seam; in-process now
Tier: Default
Only the in-process transport (the database outbox/inbox) exists now, behind a transport seam. Azure Service Bus and RabbitMQ come later; ordering maps to sessions / single active consumer. Separate databases per Module require a broker.
Why: the broker is added when extraction needs it, without touching Modules.
Check: Reviewer.
Source: 10

### MSG-16 Claim check for large payloads
Tier: Rule
Files and other large payloads never go inside messages: upload them to storage first (e.g. blob storage) and send references (`uri`, `fileName`, `contentType`, `size`).
Why: message size limits, cost and retries all break with large payloads.
Check: Reviewer.
Source: 10 (amended by 24)

### MSG-17 Messages never carry tokens
Tier: Rule
Outbox messages never carry access tokens, only the acting user's id when the consumer needs it; consumers run under the Host's own identity.
Why: tokens expire before retries and leak into storage.
Check: Reviewer (security section).
Source: 20

### MSG-18 Sagas are not part of the base Bus
Tier: Default
Use choreography between Modules. Revisit a process manager when a process needs a timeout, compensations across two or more Modules, or a status view; then ask the user.
Why: deferred until a real process needs it.
Check: Reviewer.
Source: 16 (deferred)

## Testing the Bus

### MSG-19 Three ways to test messaging
Tier: Default
Unit: call the consumer, endpoint or service directly with a hand-written fake outbox, fake repositories and fake public APIs. In-memory harness: the real Bus pipeline with in-memory stores, recording produced/consumed messages, with a wait-until-idle. Acceptance: the real Bus on a containerised database.
Why: each level catches what the one below can't.
Check: Reviewer.
Source: 10
