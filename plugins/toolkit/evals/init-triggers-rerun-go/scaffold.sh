#!/usr/bin/env bash
# A .NET repo where init already ran (every answer recorded), then a Go module was added.
source "$(dirname "$0")/../_fixtures/init.sh"
file .toolkit/profiles.json <<'JSON'
{ "profiles": ["default", { "path": ".toolkit/profile" }] }
JSON
file .toolkit/.gitignore <<'TXT'
cache/
TXT
file .toolkit/profile/profile.json <<'JSON'
{ "name": "ordering", "prefix": "ORD" }
JSON
file .toolkit/profile/settings.json <<'JSON'
{
  "answers": {
    "stacks": ["dotnet"],
    "tools.dotnet": ["dotnet-analyzers", "banned-api-analyzers", "vs-threading-analyzers", "archunitnet", "nuget-audit", "stryker-net", "aspnetcore-openapi", "oasdiff"],
    "tools.cross-stack": ["opengrep", "gitleaks", "grype", "syft", "renovate", "oasdiff"],
    "security_tools": "none",
    "ci_platform": "github",
    "flags": "Microsoft.FeatureManagement + app configuration",
    "environments": "local, dev, prod",
    "idp": "Keycloak",
    "secret_mechanism": "Kubernetes secrets from Vault",
    "registry": "GitHub Container Registry",
    "cluster": "k3s with OIDC",
    "build_agents": "hosted",
    "telemetry": "OTLP via OTEL_* environment variables",
    "broker": "InProcess"
  }
}
JSON
commit "Init"
file tools/sync/go.mod <<'GO'
module example.com/sync

go 1.25
GO
commit "Add the sync tool in Go"
