# A consumer

A consumer handles an event another Module or system published (MSG-11), or a command sent to this Module.

## Where

- `internal/{module}/features/{slice}/consumer.go` (a slice package, never the Module root), registered in `module.go` with the MessageBus from `internal/platform/messagebus`.
- The message's wire name comes from the producer's `contracts` (events) or this Module's own `contracts` (commands) (MSG-09); the struct it decodes into is declared here, in this Module (MOD-10).
- One consumer per message type, named after the intent (`OrderPlacedConsumer`, PAT-11).

## Behaviour

- Runs in its own transaction; writes and any messages it publishes go through this Module's outbox in that transaction (MSG-08, MSG-11).
- Duplicates are handled by the framework's inbox; the consumer still stays idempotent where it touches the outside world (MSG-12, API-10).
- Return `messagebus.Permanent(err)` for a message that can never succeed (it goes to dead letters); any other error is retried with backoff and jitter; a recovered panic dead-letters (GO-41, MSG-13).
- `ctx` passed on to every call; the trace continues from the message (GO-17, OBS-04). Messages never carry tokens (MSG-17).

## Tests

The acceptance test publishes the message through the in-process transport and asserts the outcome (the row, the outgoing message), not the consumer's internals (MSG-19). Add a duplicate-delivery case.
