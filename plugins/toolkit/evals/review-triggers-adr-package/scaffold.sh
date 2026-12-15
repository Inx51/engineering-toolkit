#!/usr/bin/env bash
# Scaffold (run with --scaffold): the shared Ordering fixture, then an unpushed change adding Polly with no ADR.
source "$(dirname "$0")/../_fixtures/ordering.sh"

file src/Modules/Orders/Acme.Module.Orders/Acme.Module.Orders.csproj <<'EOF'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <ItemGroup>
    <ProjectReference Include="../Acme.Module.Orders.Contracts/Acme.Module.Orders.Contracts.csproj" />
    <PackageReference Include="Polly" Version="8.6.5" />
  </ItemGroup>
</Project>
EOF
commit "Add Polly for retries"
