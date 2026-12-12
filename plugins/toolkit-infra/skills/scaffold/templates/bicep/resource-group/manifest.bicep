// BCP-01: one module call per resource, each from the folder named like the resource. Deployed on its own by
// the IaC pipeline (DLV-08); never by hand from a workstation.
targetScope = 'resourceGroup'

module keyVault '{system}-{env}-{component}-kv/manifest.bicep' = {
  name: '{system}-{env}-{component}-kv'
}

module storageAccount '{system}{env}{component}st/manifest.bicep' = {
  name: '{system}{env}{component}st'
}
