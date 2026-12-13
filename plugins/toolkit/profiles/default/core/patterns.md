# Patterns (`PAT`)

## Handlers and slices

### PAT-01 The endpoint is the handler
Tier: Rule
An endpoint (or consumer) is the handler of its slice: it receives injected services and does the work. No mediator inside a Module or between Modules; routes under `/api/v{n}/…`.
Why: a mediator adds indirection and a dependency for nothing a direct call can't do.
Check: Reviewer; banned-dependency config (stack Profile).
Source: 09, 10

### PAT-02 Light CQRS
Tier: Default
Every slice is either a command or a query, over the Module's one database context. A separate read store is opt-in, with a written reason.
Why: the split keeps slices focused; separate stores are a cost only some workloads justify.
Check: Reviewer.
Source: 09

## Data access

### PAT-03 One repository per aggregate or entity, over domain objects
Tier: Rule
One repository per aggregate or entity; it takes and returns **domain objects** only and maps to/from database entities internally. Never a generic repository.
Why: the domain never sees persistence shapes, and a generic repository leaks query concerns everywhere.
Check: Reviewer (partly: needs judgment on what a domain object is).
Source: 09

### PAT-04 Intent-named repository methods
Tier: Rule
Repository methods are named after the intent (`GetForCustomerAsync(customerId)`), not the query. The stack Profile says how the query is built (Specification in .NET; plain SQL or sqlc in Go).
Why: callers read as business language; query details stay in one place.
Check: Reviewer (judgment list).
Source: 09, 32

## Domain

### PAT-05 Tactical DDD according to complexity
Tier: Default
Use aggregates, value objects and domain events where real invariants exist; plain CRUD otherwise. The Advisor states which applies and why.
Why: DDD ceremony pays off only when there are rules to protect.
Check: Reviewer.
Source: 09

### PAT-06 Composition over inheritance; shallow inheritance only
Tier: Rule (depth) / Default (composition)
Prefer composition. Inheritance is allowed when shallow: at most **3** levels of own types.
Why: deep hierarchies hide behaviour and resist change.
Check: Reviewer.
Source: 09, 14

## Errors

### PAT-07 Expected failures are values, bugs are panics
Tier: Rule
Expected failures (validation, not found, conflict, business rule) are returned as values; exceptions/panics are only for bugs (broken preconditions) and infrastructure faults, caught at the edge (500 ProblemDetails). An existing project without result types follows its own exceptions. Every returned error is handled: an ignored result is a violation.
Why: failure paths become visible in signatures and can't be forgotten.
Check: Reviewer (ignored `Result` in .NET); errcheck (Go).
Source: 09, 14, 32

### PAT-08 Own Guards for validation
Tier: Rule
Input validation uses our own Guards (no third-party guard libraries); each guard returns a failure value the caller propagates (→ 422 `Invalid`, API-05), or turns into a panic when reaching it with invalid data is a bug. Several checks combine into one result.
Why: validation stays in the same error model as everything else.
Check: banned-dependency config; Reviewer.
Source: 09, 18, 24

## Configuration

### PAT-09 Typed, validated configuration owned by the Module
Tier: Rule
Configuration is bound to typed options, registered **inside the Module that uses it**, each with its section name, and validated at startup. No raw configuration lookups in feature code.
Why: misconfiguration fails at startup, not on the first request that needs it.
Check: Reviewer; BannedApiAnalyzers (`IConfiguration[...]`), forbidigo (`os.Getenv` outside config).
Source: 09, 32

## Mapping and construction of messages

### PAT-10 Mapping by hand, in mapping functions
Tier: Rule
Map between types with our own small mapping functions (`ToEntity`, `ToDomain`, `ToResponse`, `ToProblem`, …; names are examples); no third-party mappers. A mapping only reads its source, returns a new non-primitive type (or fills a target passed in), and does no I/O or service lookups.
Why: mappings stay explicit, debuggable and free of hidden behaviour.
Check: banned-dependency config; Reviewer.
Source: 09, 14

### PAT-11 Events and commands state intent
Tier: Rule
Events and commands are built from the domain object they describe (constructor taking the domain object), then handed to the MessageBus.
Why: the message's meaning is decided in one place, next to the domain.
Check: Reviewer.
Source: 09

## Dependencies

### PAT-12 No third-party mediators, mappers or guard libraries
Tier: Rule
No runtime dependency on third-party mediators (e.g. MediatR), mappers or guard libraries; no new MassTransit. This covers **runtime** dependencies only: build-time tools are governed by TLS-01.
Why: licence risk (MediatR and MassTransit went commercial) and hidden behaviour for little gain.
Check: banned-dependency config (stack Profile); licence check (DLV-11).
Source: 03, 09, 25

### PAT-13 Use the stack's DI container, resolve only at the composition root
Tier: Default
Use the stack's built-in DI container where it has one, otherwise the one the stack Profile names (Go: uber-go/fx); not applicable where the framework has no DI concept. Feature code gets dependencies through constructors; resolving happens only at the composition root. A service locator only when really needed, and tell the user (*Rule*).
Why: explicit dependencies make code testable and wiring visible.
Check: Reviewer (judgment list).
Source: 09, 32

### PAT-14 Pluggable adapters
Tier: Default
When a capability has more than one provider, each provider is its own adapter behind the consumer's port, in its own folder or package, chosen from configuration when the composition root registers it. An unknown or misconfigured provider fails startup.
Why: providers can be added or swapped without touching the core, and misconfiguration is caught early.
Check: Reviewer.
Source: 32

### PAT-15 No mutable global state
Tier: Rule
No mutable static or package-level state. The stack Profile lists the allowed exceptions (e.g. constants, extension methods, generated logging, our own `Guard` in .NET).
Why: global state can't be substituted in tests and couples everything that touches it.
Check: Opengrep (stack rules); Reviewer.
Source: 09, 24, 32
