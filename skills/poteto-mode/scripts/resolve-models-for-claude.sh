#!/usr/bin/env bash

if [[ -z "${1:-}" ]] || ! deno run --no-config --allow-read \
  --allow-env=HOME,USERPROFILE,ORCA_AGENT_SESSION_ID,ORCA_TERMINAL_HANDLE \
  "${BASH_SOURCE[0]%/*}/resolve-models.ts" --host claude --project "$1" 2>/dev/null; then
  printf '%s\n' 'Could not preload model routes. Run the resolver manually for details or read the model configuration before spawning.'
fi
