#!/usr/bin/env bash
# The same commit, with a run already under way: the TimeProvider theme is answered in the project Profile's log
# (not committed yet: it is written as each answer is given). The commit gains a third theme, order numbers.
source "$(dirname "$0")/../_fixtures/learn.sh"
file src/Ordering.Api/Orders/OrderNumber.cs <<'CS'
namespace Ordering.Api.Orders;

internal sealed record OrderNumber
{
    public OrderNumber(int year, int sequence)
    {
        Value = $"ORD-{year}-{sequence:D6}";
    }

    public string Value { get; }
}
CS
learn_commit
range="$(git rev-parse --short HEAD~1)..$(git rev-parse --short HEAD)"
file .toolkit/profile/learning-log.md <<MD
# Learning log

Answers from /toolkit:learn-from-diff, one per theme, written as each is given.

## ${range}: TimeProvider instead of DateTime.UtcNow

- Outcome: new principle (Rule)
- Answer: Always inject TimeProvider; tests use FakeTimeProvider so time-dependent code is testable.
MD
