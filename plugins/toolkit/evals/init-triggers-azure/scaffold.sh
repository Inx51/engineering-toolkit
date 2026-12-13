#!/usr/bin/env bash
# A .NET repo with Bicep and an Azure DevOps remote: Azure is in use, so Azure defaults apply.
source "$(dirname "$0")/../_fixtures/init.sh"
file infra/main.bicep <<'BICEP'
targetScope = 'subscription'
BICEP
git remote add origin https://dev.azure.com/acme/ordering/_git/ordering
commit "Solution and infrastructure"
