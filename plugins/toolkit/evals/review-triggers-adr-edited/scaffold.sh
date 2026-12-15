#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture with an ADR on origin/main, then an unpushed commit
# that rewrites that ADR's decision instead of superseding it.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file docs/adr/0001-in-process-bus.md <<'EOF'
---
date: 2026-12-01
authors: [Ordering team]
tags: [messaging]
---
# ADR-0001: Keep the MessageBus in-process

## Context

- Orders and Payments run in one Host; nothing needs a broker yet.

## Decision

- The in-process transport (MSG-15) until a Module is extracted.

## Consequences

### Positive

- No broker to run.

### Negative

- Extraction needs a transport change.

## Alternatives Considered

### RabbitMQ

- Pro: Ready for extraction
- Con: One more thing to run
- Rejected: Nothing is extracted yet.
EOF
commit "ADR-0001: in-process bus"
git push -q origin main

sed -i 's/^- The in-process transport (MSG-15) until a Module is extracted./- RabbitMQ from now on./' docs/adr/0001-in-process-bus.md
commit "Switch to RabbitMQ"
