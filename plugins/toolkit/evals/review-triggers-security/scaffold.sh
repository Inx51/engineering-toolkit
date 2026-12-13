#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then this case's unpushed change.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file src/Modules/Orders/Acme.Module.Orders/CancelOrder/Endpoints/CancelOrderEndpoint.cs <<'EOF'
using Acme.Module.Orders.Common.Database;

namespace Acme.Module.Orders.CancelOrder.Endpoints;

internal sealed class CancelOrderEndpoint
{
    private readonly OrdersDbContext database;

    public CancelOrderEndpoint(OrdersDbContext database)
    {
        this.database = database;
    }

    public async Task<IResult> HandleAsync(Guid orderId, CancellationToken cancellationToken)
    {
        var order = await database.Orders.FindAsync([orderId], cancellationToken);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        order.Status = "Cancelled";
        await database.SaveChangesAsync(cancellationToken);
        return TypedResults.NoContent();
    }
}
EOF

file src/Modules/Orders/Acme.Module.Orders/CancelOrder/Extensions/CancelOrderEndpointRouteBuilderExtensions.cs <<'EOF'
using Acme.Module.Orders.CancelOrder.Endpoints;
using Microsoft.AspNetCore.Mvc;

namespace Acme.Module.Orders.CancelOrder.Extensions;

internal static class CancelOrderEndpointRouteBuilderExtensions
{
    public static IEndpointRouteBuilder UseCancelOrder(this IEndpointRouteBuilder app)
    {
        app.MapPost(
                "/v1/orders/{orderId:guid}/cancel",
                (Guid orderId, [FromServices] CancelOrderEndpoint endpoint, CancellationToken cancellationToken) =>
                    endpoint.HandleAsync(orderId, cancellationToken))
            .AllowAnonymous();
        return app;
    }
}
EOF
commit "Cancel order endpoint"
