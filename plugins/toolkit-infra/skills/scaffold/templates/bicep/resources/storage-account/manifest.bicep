// BCP-02: the storage account and everything that exists only for it. Hand-written, values straight in the
// manifest (BCP-11).

// BCP-03: lookups by name for what lives elsewhere.
resource endpointSubnet 'Microsoft.Network/virtualNetworks/subnets@2025-05-01' existing = {
  name: '{system}-{env}-vnet/endpoints'
}

resource blobDnsZone 'Microsoft.Network/privateDnsZones@2024-06-01' existing = {
  name: 'privatelink.blob.${environment().suffixes.storage}'
}

resource logWorkspace 'Microsoft.OperationalInsights/workspaces@2025-02-01' existing = {
  name: '{system}-{env}-log'
}

// BCP-20: storage names allow no hyphens and at most 24 characters: {system}{env}{component}st.
// BCP-30: no shared keys. BCP-31: no public network access.
resource storageAccount 'Microsoft.Storage/storageAccounts@2025-01-01' = {
  name: '{system}{env}{component}st'
  location: '{location}'
  tags: {
    system: '{system}'
    environment: '{env}'
    owner: '{owner}'
  }
  sku: {
    name: 'Standard_ZRS'
  }
  kind: 'StorageV2'
  properties: {
    allowSharedKeyAccess: false
    allowBlobPublicAccess: false
    publicNetworkAccess: 'Disabled'
    supportsHttpsTrafficOnly: true
    minimumTlsVersion: 'TLS1_2'
    defaultToOAuthAuthentication: true
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'None'
    }
  }
}

resource blobServices 'Microsoft.Storage/storageAccounts/blobServices@2025-01-01' = {
  parent: storageAccount
  name: 'default'
  properties: {
    deleteRetentionPolicy: {
      enabled: true
      days: 7
    }
    containerDeleteRetentionPolicy: {
      enabled: true
      days: 7
    }
  }
}

resource privateEndpoint 'Microsoft.Network/privateEndpoints@2025-05-01' = {
  name: '{system}-{env}-{component}-st-pep'
  location: '{location}'
  tags: {
    system: '{system}'
    environment: '{env}'
    owner: '{owner}'
  }
  properties: {
    subnet: {
      id: endpointSubnet.id
    }
    privateLinkServiceConnections: [
      {
        name: 'blob'
        properties: {
          privateLinkServiceId: storageAccount.id
          groupIds: [
            'blob'
          ]
        }
      }
    ]
  }
}

resource privateDnsZoneGroup 'Microsoft.Network/privateEndpoints/privateDnsZoneGroups@2025-05-01' = {
  parent: privateEndpoint
  name: 'default'
  properties: {
    privateDnsZoneConfigs: [
      {
        name: 'blob'
        properties: {
          privateDnsZoneId: blobDnsZone.id
        }
      }
    ]
  }
}

// OBS-02, BCP-32: blob logs to the system's workspace.
// BCP-41: preview on purpose: 2021-05-01-preview is the newest version that scopes a diagnostic setting to a
// resource (2016-09-01, the newest GA one, is the old service-level type).
#disable-next-line use-recent-api-versions // the newest GA version can't scope to a resource; see above
resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  scope: blobServices
  name: 'workspace'
  properties: {
    workspaceId: logWorkspace.id
    logs: [
      {
        categoryGroup: 'allLogs'
        enabled: true
      }
    ]
  }
}
