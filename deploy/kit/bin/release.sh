#!/usr/bin/env bash
# Activate a release that was already uploaded to <app>/releases/<id>.
# Usage: release.sh <app> <release-id> [--skip-build]
set -euo pipefail
source "$(dirname "$0")/../lib/common.sh"

app="${1:-}"
rel="${2:-}"
skip_build=0
[[ "${3:-}" == "--skip-build" ]] && skip_build=1

[[ -n "$app" && -n "$rel" ]] || { echo "usage: release.sh <app> <release-id> [--skip-build]" >&2; exit 2; }
[[ "$rel" =~ ^[A-Za-z0-9._-]{1,64}$ ]] || die "invalid release id: $rel"

require_app "$app"
lock_app "$app"

root="$(app_dir "$app")"
rel_dir="$root/releases/$rel"
validate_release_dir "$root" "$rel_dir" || die "release not found or invalid: $rel_dir"

# Record outgoing active release BEFORE making any changes.
previous_active_dir=""
previous_active_rel=""
if [[ -L "$root/current" || -d "$root/current" ]]; then
  previous_active_dir="$(readlink -f "$root/current" 2>/dev/null || true)"
  if [[ -n "$previous_active_dir" ]]; then
    validate_release_dir "$root" "$previous_active_dir" || die "current release symlink points outside releases: $previous_active_dir"
    previous_active_rel="$(basename "$previous_active_dir")"
  fi
fi

if [[ "$previous_active_rel" == "$rel" ]]; then
  die "release $rel is already the active release"
fi

write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "0" "0" "" "starting"
log "activating $app -> $rel (previous=${previous_active_rel:-none})"

# 1. Link shared resources (never overwritten by a deploy).
mkdir -p "$root/shared"
for item in .env storage; do
  if [[ -e "$root/shared/$item" && ! -e "$rel_dir/$item" ]]; then
    ln -s "$root/shared/$item" "$rel_dir/$item"
    log "linked shared/$item"
  fi
done

# 2. Build step.
if [[ $skip_build -eq 0 && -f "$rel_dir/composer.json" ]] && command -v composer >/dev/null 2>&1; then
  log "composer install"
  if ! ( cd "$rel_dir" && composer install --no-dev --prefer-dist --no-interaction \
      --optimize-autoloader --no-progress ); then
    write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "0" "0" "" "failed_build"
    die "composer install failed before activation"
  fi
fi
if [[ $skip_build -eq 0 && -f "$rel_dir/package.json" ]] && command -v npm >/dev/null 2>&1 \
   && grep -q '"build"' "$rel_dir/package.json"; then
  log "npm ci && npm run build"
  if ! ( cd "$rel_dir" && npm ci --omit=dev --no-audit --no-fund && npm run build ); then
    write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "0" "0" "" "failed_build"
    die "npm build failed before activation"
  fi
fi

# 3. Pre-activation hooks (DB backup, migrate, cache warm, build).
# Failure here MUST NOT swap current; active release remains untouched.
write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "0" "0" "" "pre_activate"
export DEPLOY_RELEASE_ID="$rel"
if ! run_hook "$rel_dir" pre-activate; then
  write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "0" "0" "" "failed_pre_activate"
  die "pre-activate failed before symlink swap; active release unchanged (${previous_active_rel:-none})"
fi

# 4. Remember the outgoing release, then swap atomically.
if [[ -n "$previous_active_dir" ]]; then
  printf '%s\n' "$previous_active_dir" > "$root/.previous"
fi
swap_current "$root" "$rel_dir"

current_after_swap="$(readlink -f "$root/current" 2>/dev/null || true)"
expected_real="$(readlink -f "$rel_dir" 2>/dev/null || true)"
[[ "$current_after_swap" == "$expected_real" ]] || die "symlink verification failed after swap_current"

write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "1" "0" "" "activated"
log "current -> $rel"

# 5. Post-activation hooks (restart web, reload php-fpm, restart queue worker, health check).
write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "1" "0" "" "post_activate"
if ! run_hook "$rel_dir" post-activate; then
  write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "1" "0" "" "failed_post_activate"
  die "post-activate failed after symlink swap; activation state recorded for rollback"
fi

write_deploy_state "$root" "$rel" "$rel_dir" "$previous_active_rel" "$previous_active_dir" "1" "0" "" "completed"

# 6. Prune old releases (keep newest N, always keep current + previous).
current_real="$(readlink -f "$root/current")"
previous_real="$(cat "$root/.previous" 2>/dev/null || true)"
mapfile -t all < <(find "$root/releases" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -r)
kept=0
for name in "${all[@]}"; do
  dir="$root/releases/$name"
  dir_real="$(readlink -f "$dir" 2>/dev/null || printf '%s' "$dir")"
  [[ "$dir_real" == "$current_real" || "$dir_real" == "$previous_real" || "$dir_real" == "$previous_active_dir" ]] && continue
  kept=$((kept + 1))
  if [[ $kept -gt $KEEP_RELEASES ]]; then
    rm -rf "$dir"
    log "pruned $name"
  fi
done

log "done: $app @ $rel"
