#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PATTERN="from ['\"]@/lib/api-client['\"]|from ['\"]\.?\.?/.*lib/api-client['\"]"

if command -v rg >/dev/null 2>&1; then
  matches="$(rg -n --glob '!src/lib/api-client.ts' "$PATTERN" "$ROOT/apps/web/src" || true)"
else
  matches="$(grep -rnE --exclude="api-client.ts" "$PATTERN" "$ROOT/apps/web/src" || true)"
fi

if [[ -n "$matches" ]]; then
  printf 'Non-canonical API client imports found:\n%s\n' "$matches" >&2
  exit 1
fi

printf 'Frontend API client imports are canonical.\n'
