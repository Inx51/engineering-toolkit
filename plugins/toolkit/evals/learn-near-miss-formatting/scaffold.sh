#!/usr/bin/env bash
# The last commit only re-indents a file and updates a lock file.
source "$(dirname "$0")/../_fixtures/learn.sh"
sed -i 's/^    /  /' src/Ordering.Api/Orders/OrderService.cs
file packages.lock.json <<'JSON'
{ "version": 2, "dependencies": {} }
JSON
commit "Format"
