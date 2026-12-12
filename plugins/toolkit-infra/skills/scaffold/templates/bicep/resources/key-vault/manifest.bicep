// BCP-02: the Key Vault and everything that exists only for it: private endpoint + DNS zone group, diagnostic
// settings, the role assignments granted on it. Hand-written, values straight in the manifest (BCP-11).

// BCP-03: lookups by name for what lives elsewhere.
resource endpointSubnet 'Microsoft.Network/virtualNetworks/subnets@2025-05-01' existing = {
  name: '{system}-{env}-vnet/endpoints'
}

resource vaultDnsZone 'Microsoft.Network/privateDnsZones@2024-06-01' existing = {
  name: 'privatelink.vaultcore.azure.net'
}

resource logWorkspace 'Microsoft.OperationalInsights/workspaces@2025-02-01' existing = {
  name: '{system}-{env}-log'
}

resource hostIdentity 'Microsoft.ManagedIdentity/userAssignedIdentities@2024-11-30' existing = {
  name: '{system}-{env}-{host}-id'
}

// BCP-20: {system}-{env}-{component}-kv (at most 24 characters). BCP-30: RBAC, no access policies.
// BCP-31: no public network access.
resource keyVault 'Microsoft.KeyVault/vaults@2025-05-01' = {
  name: '{system}-{env}-{component}-kv'
  location: '{location}'
  tags: {
    system: '{system}'
    environment: '{env}'
    owner: '{owner}'
  }
  properties: {
    tenantId: tenant().tenantId
    sku: {
      family: 'A'
      name: 'standard'
    }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
    enablePurgeProtection: true
    publicNetworkAccess: 'Disabled'
    networkAcls: {
      defaultAction: 'Deny'
      bypass: 'None'
    }
  }
}

resource privateEndpoint 'Microsoft.Network/privateEndpoints@2025-05-01' = {
  name: '{system}-{env}-{component}-kv-pep'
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
        name: 'vault'
        properties: {
          privateLinkServiceId: keyVault.id
          groupIds: [
            'vault'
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
        name: 'vault'
        properties: {
          privateDnsZoneId: vaultDnsZone.id
        }
      }
    ]
  }
}

// OBS-02, BCP-32: audit logs to the system's workspace.
// BCP-41: preview on purpose: 2021-05-01-preview is the newest version that scopes a diagnostic setting to a
// resource (2016-09-01, the newest GA one, is the old service-level type).
#disable-next-line use-recent-api-versions // the newest GA version can't scope to a resource; see above
resource diagnostics 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  scope: keyVault
  name: 'workspace'
  properties: {
    workspaceId: logWorkspace.id
    logs: [
      {
        categoryGroup: 'audit'
        enabled: true
      }
      {
        categoryGroup: 'allLogs'
        enabled: true
      }
    ]
  }
}

// BCP-30, SEC-08: least privilege, scoped to this vault: the Host's identity reads secrets.
var keyVaultSecretsUser = subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '4633458b-17de-408a-b874-0445c86b69e6')

resource hostReadsSecrets 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: keyVault
  name: guid(keyVault.id, hostIdentity.id, keyVaultSecretsUser)
  properties: {
    roleDefinitionId: keyVaultSecretsUser
    principalId: hostIdentity.properties.principalId
    principalType: 'ServicePrincipal'
  }
}
