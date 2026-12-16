# Knowledge skill `toolkit-infra:bicep`

Azure infrastructure in Bicep: folders named like their Azure resources, private endpoints, diagnostics and scoped role assignments, checked offline with `bicep lint`, `bicep build` and PSRule. **Never runs `az` or anything reaching an Azure subscription without the user's explicit permission for that run.**

## How it starts

Automatically, by its description (`.bicep`, `bicepconfig.json`, `ps-rule.yaml`, a request naming Bicep, an Azure resource or a resource group), or `/toolkit-infra:bicep`.

## What it reads

- `bicep.md` from the Profile cache (no areas)
- the `core/` files it cites, `project.md`

## What it does and writes

- Nothing. It tells the agent how to check offline; names over Azure limits are proposed and asked; explanations cite BCP IDs.
- No Profile cache in the repo: tells the user a new session builds it.

## Example

"Add a Key Vault for the shop's dev environment in Bicep" → reads `bicep.md`.

## See also

- [`SKILL.md`](SKILL.md)
- [`bicep` Profile](../../../toolkit/profiles/default/bicep/README.md)
- [toolkit-infra plugin](../../README.md)
