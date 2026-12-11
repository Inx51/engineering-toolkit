#!/usr/bin/env bash
# Scaffold (run with --scaffold, through scripts/eval-stack.sh).
source "$(dirname "$0")/../_fixtures/acme.sh"
acme_solution
project_part dotnet/code.md <<'EOF'
### NET-21 Never primary constructors or positional records
Retires NET-21: the Acme team uses primary constructors for injected dependencies; positional records stay banned by NET-22.
EOF
