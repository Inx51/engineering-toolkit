#!/usr/bin/env bash
# Scaffold (run with --scaffold, through scripts/eval-stack.sh).
source "$(dirname "$0")/../_fixtures/acme.sh"
git -c user.name=eval -c user.email=eval@example.com commit -q --allow-empty -m "Empty repo"
