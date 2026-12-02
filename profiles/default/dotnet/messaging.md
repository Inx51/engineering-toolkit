# .NET MessageBus (`NET` 50–59)

The `MessageBus` Framework Library implements MSG-07 … MSG-15.

### NET-50 Module wiring
Tier: Rule
Each `Add{Module}()` calls `services.AddModuleBus<TDbContext>(schema)`, which returns a builder that slices register consumers on. The outbox is `IOutbox<TDbContext>`, keyed per Module.
Why: each Module's outbox and inbox live in its own schema (MSG-10).
Check: Reviewer.
Source: 10

### NET-51 Publishing
Tier: Rule
`outbox.Publish(new OrderPlacedV1(order))` for events, `outbox.Send(new …V1(…))` for commands, committed by the slice's own `SaveChangesAsync`.
Why: implements MSG-08, PAT-11.
Check: Reviewer.
Source: 10

### NET-52 Consumers
Tier: Rule
`IConsumer<IEmailSentV1>.ConsumeAsync(message, context, ct)` returns `Task<Result>`. Classes are named `{Contract}Consumer` (e.g. `EmailSentV1Consumer`) in the slice's `Consumers/` folder, registered in `Add{Slice}()` with `AddConsumer<IEmailSentV1, EmailSentV1, EmailSentV1Consumer>()`. The JSON is deserialised into the consumer's own record; the contract interface name is the wire type name. A failed `Result` dead-letters immediately; an exception retries (MSG-13).
Why: implements MSG-11, MSG-13.
Check: Reviewer.
Source: 10

### NET-53 Locking per database
Tier: Default
SQL Server/Azure SQL dispatch uses `READPAST, UPDLOCK, ROWLOCK`; PostgreSQL uses `FOR UPDATE SKIP LOCKED`. Message ids are Guid v7.
Why: several replicas dispatch without blocking each other.
Check: framework tests.
Source: 10

### NET-54 Bus options
Tier: Default
Polling interval (5 s), `Retry.Jitter` (`None | Full`, default `Full`), max attempts (5), retention (7 days) are Options of the MessageBus; ordering via `orderingKey` on publish and `.Ordered()` on the consumer registration.
Why: implements MSG-10, MSG-13, MSG-14.
Check: Reviewer.
Source: 10

### NET-55 Bus test doubles
Tier: Default
Unit tests use a hand-written `FakeOutbox`; integration uses the in-memory harness with `WaitUntilIdleAsync()`; acceptance tests run the real Bus on Testcontainers SQL.
Why: implements MSG-19.
Check: Reviewer.
Source: 10
