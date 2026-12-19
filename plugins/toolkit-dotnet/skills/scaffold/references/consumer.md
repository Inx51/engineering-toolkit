# A Consumer

A slice in the receiving Module reacts to another Module's event (or receives a command addressed to it). Events live in the producer's Contracts, commands in the receiver's (MSG-09).

## Files (NET-52)

```
Features/{Slice}/Consumers/{Contract}Consumer.cs   # e.g. OrderPlacedV1Consumer : IConsumer<IOrderPlacedV1>
Features/{Slice}/Events/{Contract}.cs              # the receiver's own internal sealed record OrderPlacedV1 : IOrderPlacedV1,
                                          # a classic constructor with a parameter per property (NET-06, NET-21)
Features/{Slice}/Extensions/ModuleBusBuilderExtensions.cs   # registers the consumer on the Module's bus builder
```

- `ConsumeAsync(message, context, ct)` returns `Task<Result>`: a failed `Result` dead-letters at once, an exception retries (MSG-13). Duplicates are handled by the framework's inbox (MSG-12); the consumer still must not depend on order unless ordering was opted into (MSG-14).
- Register with `AddConsumer<IOrderPlacedV1, OrderPlacedV1, OrderPlacedV1Consumer>()` in `Add{Slice}()`; the Module's `Add{Module}` calls `AddModuleBus<{Module}DbContext>(schema)` (NET-50).
- The consumer runs in its own transaction and writes only its own Module's data (MSG-11). Anything it publishes goes through its outbox (MSG-08). Messages never carry tokens (MSG-17).
- The receiving Module references the producer's **Contracts** project only.

## Tests (MSG-19)

1. Acceptance: Given the event is published (through the in-process transport), Then the receiving Module's observable state or API shows the effect. Run it red first.
2. Unit: the consumer with the bus test doubles (NET-55) for the failure paths: invalid message → failed `Result`.
