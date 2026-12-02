#!/usr/bin/env bash
# Activation-aware rollback to the previous active release, or list releases.
# Usage: rollback.sh <app> --list
#        rollback.sh <app> [--if-activated] [--target <release-id>]
set -euo pipefail
source "$(dirname "$0")/../lib/common.sh"

app="${1:-}"
shift || true

if [[ "${1:-}" == "--list" ]]; then
  require_app "$app"
  root="$(app_dir "$app")"
  current_real="$(readlink -f "$root/current" 2>/dev/null || true)"
  for name in $(find "$root/releases" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -r); do
    mark="  "
    [[ "$(readlink -f "$root/releases/$name" 2>/dev/null || true)" == "$current_real" ]] && mark="* "
    printf '%s%s\n' "$mark" "$name"
  done
  exit 0
fi

if_activated=0
expected_target=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --if-activated)
      if_activated=1
      shift
      ;;
    --target)
      expected_target="${2:-}"
      [[ -n "$expected_target" ]] || die "--target requires a release id"
      shift 2
      ;;
    *)
      die "unknown option: $1"
      ;;
  esac
done

require_app "$app"
lock_app "$app"

root="$(app_dir "$app")"
state_file="$(state_file_path "$root")"

state_target_rel="$(read_deploy_state_value "$state_file" "target_release")"
state_target_dir="$(read_deploy_state_value "$state_file" "target_dir")"
state_prev_rel="$(read_deploy_state_value "$state_file" "previous_release")"
state_prev_dir="$(read_deploy_state_value "$state_file" "previous_dir")"
state_activated="$(read_deploy_state_value "$state_file" "activated")"
state_rolled_back="$(read_deploy_state_value "$state_file" "rolled_back")"
state_rolled_back_to="$(read_deploy_state_value "$state_file" "rolled_back_to")"
state_phase="$(read_deploy_state_value "$state_file" "phase")"

current_real="$(readlink -f "$root/current" 2>/dev/null || true)"
current_rel=""
[[ -n "$current_real" ]] && current_rel="$(basename "$current_real")"

if [[ $if_activated -eq 1 ]]; then
  if [[ ! -f "$state_file" ]]; then
    log "rollback skipped: no deploy state recorded; current remains ${current_rel:-none}"
    exit 0
  fi

  if [[ "$state_activated" != "1" ]]; then
    log "rollback skipped: release ${state_target_rel:-unknown} was not activated (phase=${state_phase:-unknown}); keeping active release ${current_rel:-none}"
    exit 0
  fi

  if [[ -n "$expected_target" && ( "$state_target_rel" != "$expected_target" || "$current_rel" != "$expected_target" ) ]]; then
    log "rollback skipped: target $expected_target is not the active release (${current_rel:-none})"
    exit 0
  fi
fi

if [[ -n "$expected_target" && -n "$state_target_rel" && "$state_target_rel" != "$expected_target" ]]; then
  die "rollback aborted: expected target $expected_target does not match deploy state target $state_target_rel"
fi

# Prevent duplicate/accidental double rollback on the same deployment state.
if [[ "$state_rolled_back" == "1" ]]; then
  log "rollback skipped (idempotent): already rolled back to ${state_rolled_back_to:-unknown}; current remains ${current_rel:-none}"
  exit 0
fi

# Determine exact rollback target: prefer state_prev_dir recorded at start of deployment.
prev_dir=""
if [[ -f "$state_file" && "$state_activated" == "1" ]]; then
  prev_dir="$state_prev_dir"
elif [[ -f "$root/.previous" ]]; then
  prev_dir="$(cat "$root/.previous" 2>/dev/null || true)"
fi

[[ -n "$prev_dir" ]] || die "no valid previous release recorded for $app; refusing rollback"
validate_release_dir "$root" "$prev_dir" || die "previous release is missing or invalid: $prev_dir"

prev_real="$(readlink -f "$prev_dir")"
prev_rel="$(basename "$prev_real")"

if [[ -n "$current_real" && "$prev_real" == "$current_real" ]]; then
  die "rollback target ($prev_rel) is already the active release"
fi

swap_current "$root" "$prev_real"

verified_current="$(readlink -f "$root/current" 2>/dev/null || true)"
[[ "$verified_current" == "$prev_real" ]] || die "rollback symlink verification failed: expected $prev_real, got ${verified_current:-none}"

write_deploy_state \
  "$root" \
  "${state_target_rel:-$current_rel}" \
  "${state_target_dir:-$current_real}" \
  "$prev_rel" \
  "$prev_real" \
  "1" \
  "1" \
  "$prev_rel" \
  "rolled_back"

log "rolled back $app: ${current_rel:-none} -> $prev_rel (note: database migrations are NOT auto-reverted)"

export ROLLBACK_MODE=1
export DEPLOY_RELEASE_ID="$prev_rel"
run_hook "$prev_real" post-activate

log "rollback complete and verified: $app @ $prev_rel"
