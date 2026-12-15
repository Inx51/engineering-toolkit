#!/usr/bin/env bash
# The ordering .NET repo after init, already on EF Core: a package of the same family needs no ADR.
source "$(dirname "$0")/../_fixtures/learn.sh"
file src/Ordering.Api/Ordering.Api.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
  </PropertyGroup>
  <ItemGroup>
    <PackageReference Include="Microsoft.EntityFrameworkCore" Version="10.0.1" />
    <PackageReference Include="Microsoft.EntityFrameworkCore.SqlServer" Version="10.0.1" />
  </ItemGroup>
</Project>
XML
commit "Orders on EF Core"
