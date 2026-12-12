#!/usr/bin/env bash
# Scaffold (run with --scaffold, through scripts/eval-stack.sh).
source "$(dirname "$0")/../_fixtures/storefront.sh"
storefront_backend
storefront_frontend
