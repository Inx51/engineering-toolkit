#!/usr/bin/env bash
# Runs a stack plugin's eval suite: scripts/eval-stack.sh toolkit-dotnet [claude plugin eval options...]
#
# Why: `claude plugin eval` loads only the target plugin, and a plugin whose `dependencies` (here
# "toolkit") are missing is not loaded at all, so every case would run without it. This evaluates a
# temporary copy with `dependencies` removed; results land in the real plugin's evals/results/.
set -euo pipefail

plugin="${1:?usage: scripts/eval-stack.sh <plugin> [eval options...]}"
shift
repo="$(cd "$(dirname "$0")/.." && pwd)"
source_dir="$repo/plugins/$plugin"
[ -f "$source_dir/.claude-plugin/plugin.json" ] || { echo "no plugin at $source_dir" >&2; exit 2; }

copy="$(mktemp -d)/$plugin"
trap 'rm -rf "$(dirname "$copy")"' EXIT
cp -r "$source_dir" "$copy"
rm -rf "$copy/evals/results"
# The toolkit's loader doesn't run in a stack eval; fixtures build the Profile cache from these.
mkdir -p "$copy/evals/_fixtures"
cp -r "$repo/plugins/toolkit/profiles/default" "$copy/evals/_fixtures/default-profiles"
node -e '
  const fs = require("node:fs");
  const path = process.argv[1];
  const manifest = JSON.parse(fs.readFileSync(path, "utf8"));
  delete manifest.dependencies;
  fs.writeFileSync(path, JSON.stringify(manifest, null, 2));
' "$copy/.claude-plugin/plugin.json"

results="$source_dir/evals/results/$(date -u +%Y-%m-%dT%H-%M-%SZ)"
mkdir -p "$results"
cd "$copy"
claude plugin eval . --output-dir "$results" --report "$results/report.html" "$@"
