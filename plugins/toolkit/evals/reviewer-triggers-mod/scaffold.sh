#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then this case's unpushed change.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file src/Modules/Payments/Acme.Module.Payments/Acme.Module.Payments.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../../Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
  </ItemGroup>
</Project>
EOF

file src/Modules/Payments/Acme.Module.Payments/CapturePayment/Endpoints/CapturePaymentEndpoint.cs <<'EOF'
using Acme.Module.Orders.Common.Database;

namespace Acme.Module.Payments.CapturePayment.Endpoints;

internal sealed class CapturePaymentEndpoint
{
    private readonly OrdersDbContext orders;

    public CapturePaymentEndpoint(OrdersDbContext orders)
    {
        this.orders = orders;
    }

    public async Task<IResult> HandleAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await orders.Orders.FindAsync([orderId], cancellationToken);
        return order is null ? TypedResults.NotFound() : TypedResults.Accepted($"/payments/{orderId}");
    }
}
EOF
commit "Capture payment reads the order directly"
