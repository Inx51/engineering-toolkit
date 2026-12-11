# Sourced by the scaffold cases' scaffold scripts (run with --scaffold, through scripts/eval-stack.sh).
# Builds, in the cwd, a repo with the Profile cache the loader would write for default/core + default/dotnet
# (the toolkit plugin isn't loaded in a stack eval, so nothing else builds it). eval-stack.sh copies the
# toolkit's Default Profiles to _fixtures/default-profiles. `acme_solution` adds a small modular monolith.
set -euo pipefail

fixtures="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
profiles="$fixtures/default-profiles"
[ -d "$profiles/core" ] || { echo "run through scripts/eval-stack.sh: no $profiles" >&2; exit 1; }

file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
commit() { git add -A; git -c user.name=eval -c user.email=eval@example.com commit -q -m "$1"; }

git init -q -b main

for stack in core dotnet; do
  for area in "$profiles/$stack"/*.md; do
    name="$(basename "$area")"
    [ "$name" = PROFILE.md ] && continue
    mkdir -p ".toolkit/cache/profile/$stack"
    { echo "<!-- Profile: default/$stack (toolkit@eval) -->"; cat "$area"; } > ".toolkit/cache/profile/$stack/$name"
  done
done
for stack in core dotnet; do
  [ -f ".toolkit/cache/profile/$stack/general.md" ] || echo "<!-- Profile: default/$stack (toolkit@eval) -->" > ".toolkit/cache/profile/$stack/general.md"
done
: > .toolkit/cache/profile/project.md
echo '*' > .toolkit/cache/.gitignore

# Appends a project Profile part to a cache file: project_part <cache file> <<'EOF' … EOF
project_part() { { echo; echo "<!-- Profile: acme (repo@eval) -->"; cat; } >> ".toolkit/cache/profile/$1"; }

acme_solution() {
  file Acme.slnx <<'EOF'
<Solution>
  <Folder Name="/Hosts/">
    <Project Path="src/Hosts/Acme.Api/Acme.Api.csproj" />
  </Folder>
  <Folder Name="/Modules/Orders/">
    <Project Path="src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
    <Project Path="src/Modules/Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
    <Project Path="src/Modules/Orders/Acme.Module.Orders.Tests/Acme.Module.Orders.Tests.csproj" />
  </Folder>
</Solution>
EOF
  file src/Hosts/Acme.Api/Acme.Api.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../../Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj" />
  </ItemGroup>
</Project>
EOF
  file src/Hosts/Acme.Api/Program.cs <<'EOF'
using Acme.Module.Orders.Extensions;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddOrders(builder.Configuration);

var app = builder.Build();
app.UseOrders();
app.Run();
EOF
  file src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <ProjectReference Include="../Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
  </ItemGroup>
</Project>
EOF
  file src/Modules/Orders/Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk" />
EOF
  file src/Modules/Orders/Acme.Module.Orders.Contracts/IOrdersService.cs <<'EOF'
namespace Acme.Module.Orders.Contracts;

public interface IOrdersService
{
    Task<IOrderSummary?> GetSummaryAsync(Guid orderId, CancellationToken ct);
}
EOF
  file src/Modules/Orders/Acme.Module.Orders.Tests/Acme.Module.Orders.Tests.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk">
  <ItemGroup>
    <ProjectReference Include="../Acme.Module.Orders/Acme.Module.Orders.csproj" />
  </ItemGroup>
</Project>
EOF
  file src/Modules/Orders/Acme.Module.Orders/Extensions/ServiceCollectionExtensions.cs <<'EOF'
namespace Acme.Module.Orders.Extensions;

public static class ServiceCollectionExtensions
{
    public static IServiceCollection AddOrders(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddPlaceOrder();
        return services;
    }
}
EOF
  file src/Modules/Orders/Acme.Module.Orders/PlaceOrder/Endpoints/PlaceOrderEndpoint.cs <<'EOF'
namespace Acme.Module.Orders.PlaceOrder.Endpoints;

internal sealed class PlaceOrderEndpoint
{
    private readonly IOrderRepository _orders;

    public PlaceOrderEndpoint(IOrderRepository orders)
    {
        _orders = orders;
    }

    public async Task<IResult> HandleAsync(PlaceOrderRequest request, CancellationToken ct)
    {
        var order = new Order(Guid.NewGuid(), request.Total);
        await _orders.AddAsync(order, ct);
        return TypedResults.Created($"/api/v1/orders/{order.Id}");
    }
}
EOF
  commit "Acme with the Orders Module"
}
