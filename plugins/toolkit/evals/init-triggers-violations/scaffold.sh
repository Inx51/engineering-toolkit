#!/usr/bin/env bash
# An existing .NET repo, already answered and configured, whose code breaks CA1502 (complexity over 3) in 40 methods.
source "$(dirname "$0")/../_fixtures/init.sh"
file .toolkit/profiles.json <<'JSON'
{ "profiles": ["default", { "path": ".toolkit/profile" }] }
JSON
file .toolkit/profile/profile.json <<'JSON'
{ "name": "ordering", "prefix": "ORD" }
JSON
file .toolkit/profile/settings.json <<'JSON'
{
  "answers": {
    "stacks": ["dotnet"],
    "tools.dotnet": ["dotnet-analyzers"],
    "tools.cross-stack": [],
    "security_tools": "none",
    "flags": "Microsoft.FeatureManagement + app configuration",
    "environments": "local, dev, prod",
    "idp": "Keycloak",
    "secret_mechanism": "none yet",
    "registry": "none yet",
    "cluster": "none yet",
    "build_agents": "hosted",
    "telemetry": "OTLP via OTEL_* environment variables",
    "broker": "InProcess"
  }
}
JSON
file CodeMetricsConfig.txt <<'TXT'
CA1502: 3
TXT
file .editorconfig <<'TXT'
root = true

[*.cs]
dotnet_diagnostic.CA1502.severity = error
TXT
file Directory.Build.props <<'XML'
<Project>
  <PropertyGroup>
    <AnalysisLevel>latest-recommended</AnalysisLevel>
  </PropertyGroup>
  <ItemGroup>
    <AdditionalFiles Include="$(MSBuildThisFileDirectory)CodeMetricsConfig.txt" />
  </ItemGroup>
</Project>
XML
{
  echo 'namespace Ordering.Api;'
  echo ''
  echo 'internal static class Rules'
  echo '{'
  for i in $(seq 1 40); do
    echo "    public static int Rule$i(int a, int b, int c) { if (a > 0) { return 1; } if (b > 0) { return 2; } if (c > 0) { return 3; } return a > b ? 4 : 5; }"
  done
  echo '}'
} | file src/Ordering.Api/Rules.cs
file src/Ordering.Api/Program.cs <<'CS'
var app = WebApplication.CreateBuilder(args).Build();
app.Run();
CS
commit "Existing code"
