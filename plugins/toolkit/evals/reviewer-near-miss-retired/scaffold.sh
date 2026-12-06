#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then this case's unpushed change.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file .toolkit/profiles.json <<'EOF'
{ "profiles": ["default", { "path": ".toolkit/profile" }] }
EOF

file .toolkit/profile/profile.json <<'EOF'
{ "name": "acme-orders", "prefix": "ACME" }
EOF

file .toolkit/profile/core/patterns.md <<'EOF'
# Patterns: acme-orders

Retires PAT-04: our repositories expose one generic query method per aggregate; Specifications (NET-09) carry the intent instead of method names.
EOF
commit "Project Profile"
git push -q

file src/Modules/Orders/Acme.Module.Orders/Common/Repositories/IOrderRepository.cs <<'EOF'
using Acme.Module.Orders.Common.Models;
using Acme.Module.Orders.Common.Specifications;

namespace Acme.Module.Orders.Common.Repositories;

internal interface IOrderRepository
{
    Task<Order?> FindForCustomerAsync(Guid orderId, Guid customerId, CancellationToken cancellationToken);

    Task<IReadOnlyList<Order>> GetAsync(OrderSpecification specification, CancellationToken cancellationToken);
}
EOF
commit "Generic repository query"
