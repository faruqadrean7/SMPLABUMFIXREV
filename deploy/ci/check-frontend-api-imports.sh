#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
matches="$(rg -n --glob '!src/lib/api-client.ts' "from ['\"]@/lib/api-client['\"]|from ['\"]\.?\.?/.*lib/api-client['\"]" "$ROOT/apps/web/src" || true)"

if [[ -n "$matches" ]]; then
  printf 'Non-canonical API client imports found:\n%s\n' "$matches" >&2
  exit 1
fi

printf 'Frontend API client imports are canonical.\n'
