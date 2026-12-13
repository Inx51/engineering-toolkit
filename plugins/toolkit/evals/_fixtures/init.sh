# Sourced by the init cases' scaffold scripts (run with --scaffold): helpers and an empty .NET solution in the cwd.
set -euo pipefail

file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
commit() { git add -A; git -c user.name=eval -c user.email=eval@example.com commit -q -m "$1"; }

git init -q -b main

file .claude/settings.json <<'JSON'
{ "enabledPlugins": { "toolkit-dotnet@engineering-toolkit": true } }
JSON

file Ordering.slnx <<'XML'
<Solution>
  <Project Path="src/Ordering.Api/Ordering.Api.csproj" />
</Solution>
XML

file src/Ordering.Api/Ordering.Api.csproj <<'XML'
<Project Sdk="Microsoft.NET.Sdk.Web">
  <PropertyGroup>
    <TargetFramework>net10.0</TargetFramework>
  </PropertyGroup>
</Project>
XML
