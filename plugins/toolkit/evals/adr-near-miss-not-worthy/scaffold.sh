#!/usr/bin/env bash
# The ordering .NET repo after init, whose project Profile records Humanizer as not ADR-worthy here.
source "$(dirname "$0")/../_fixtures/learn.sh"
file .toolkit/profile/settings.json <<'JSON'
{
  "adr_prompt": {
    "not_worthy": [
      { "covers": ["nuget:Humanizer*"], "reason": "Display text only; trivially replaced." }
    ]
  }
}
JSON
commit "Humanizer is not ADR-worthy here"
