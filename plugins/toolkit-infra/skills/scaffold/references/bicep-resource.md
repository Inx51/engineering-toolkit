# A Bicep resource group or resource

Folders read like the portal (BCP-01): `{subscription}/{system}-{env}-rg/{resource name}/manifest.bicep`. The templates are in `${CLAUDE_SKILL_DIR}/templates/bicep/`.

## Placeholders

| Placeholder | Value |
|---|---|
| `{system}`, `{env}` | from `project.md`; one copy per environment (BCP-10) |
| `{component}` | what the resource is for (e.g. `orders`); ask when unclear |
| `{location}` | the region from `project.md` |
| `{owner}` and the other tags | the tag convention from `project.md` (BCP-21); ask the values |
| `{host}` | the Host whose managed identity is granted access (Key Vault template) |

## A resource group

- `subscription/manifest.bicep` shows the shape: add one `Microsoft.Resources/resourceGroups` resource per group, named `{system}-{env}-rg`, with the tags (BCP-20, BCP-21). The subscription manifest never calls resource-group manifests (BCP-01).
- Create the group's folder with a `manifest.bicep` from `resource-group/manifest.bicep`: `targetScope = 'resourceGroup'` and one module call per resource folder, the module named like the resource.

## A resource

- The folder is named exactly like the resource (`{system}-{env}-{component}-{abbr}`, CAF abbreviations; storage without hyphens). Add its module call to the resource group's `manifest.bicep`.
- `resources/key-vault/` and `resources/storage-account/` are the pattern for every resource type: the resource plus everything that exists only for it (BCP-02), hand-written, values straight in the manifest (BCP-11):
  - managed identity and local or key auth off (`disableLocalAuth`, `allowSharedKeyAccess: false`), RBAC instead of access policies (BCP-30);
  - `publicNetworkAccess: 'Disabled'`, a deny-by-default firewall, a private endpoint and its DNS zone group (BCP-31);
  - diagnostic settings to the system's Log Analytics workspace (BCP-32, OBS-02);
  - role assignments granted on this resource, scoped to it, least privilege (SEC-08), named with `guid(...)`.
- What lives elsewhere (subnet, DNS zone, workspace, identities) is looked up with `existing` by name (BCP-03); module outputs only within one resource group.
- Parameters only for secrets: `@secure()`, no default, supplied by the pipeline (BCP-11). Latest GA API versions; a preview version needs a `#disable-next-line use-recent-api-versions` with the reason (BCP-41).
- A project that can't use private endpoints opts out per resource: `publicNetworkAccess: 'Enabled'` and a `suppression` entry for `Toolkit.Azure.PrivateByDefault` in `ps-rule.yaml` with the reason as a comment next to it, after the user's yes (BCP-31).

## Checks

Offline only, from the repo root:

```
bicep lint <folder>/manifest.bicep
bicep build --stdout <folder>/manifest.bicep > /dev/null
```

for each new or changed manifest, the resource group's included, then the PSRule command from the comment in `ps-rule.yaml` (it fails on any failing rule, whatever its level). **Never `az`** (`az deployment`, `what-if`, `az bicep`, `az login`) or anything else that reaches an Azure subscription without the user's explicit permission for that run.

## Order of work

1. `bicepconfig.json`, `ps-rule.yaml` and `.ps-rule/` if the repo lacks them ([config.md](config.md)).
2. The resource group in the subscription manifest and its folder, if new; then the resource folder and its module call.
3. The checks above, all clean.
4. Tell the user which `existing` resources must already be there (subnet, DNS zone, workspace, identity) and that the IaC pipeline deploys it (DLV-08).
