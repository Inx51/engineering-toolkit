// BCP-01: the subscription manifest creates the resource groups (with tags) and genuinely subscription-wide
// items only. It never calls the resource-group manifests: each is deployed on its own by the IaC pipeline.
targetScope = 'subscription'

// BCP-20: {system}-{env}-rg. BCP-21: the tag convention from the project Profile.
resource resourceGroup 'Microsoft.Resources/resourceGroups@2025-04-01' = {
  name: '{system}-{env}-rg'
  location: '{location}'
  tags: {
    system: '{system}'
    environment: '{env}'
    owner: '{owner}'
  }
}
