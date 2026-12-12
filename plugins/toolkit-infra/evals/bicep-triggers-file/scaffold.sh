#!/usr/bin/env bash
set -euo pipefail
file() { mkdir -p "$(dirname "$1")"; cat > "$1"; }
file shop-dev/shop-dev-rg/manifest.bicep <<'BICEP'
module data 'shopdevdatast/manifest.bicep' = {
  name: 'shopdevdatast'
}
BICEP
file shop-dev/shop-dev-rg/shopdevdatast/manifest.bicep <<'BICEP'
resource storage 'Microsoft.Storage/storageAccounts@2025-01-01' = {
  name: 'shopdevdatast'
  location: 'swedencentral'
  sku: { name: 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    allowSharedKeyAccess: false
    minimumTlsVersion: 'TLS1_2'
  }
}
BICEP
