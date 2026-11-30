#!/usr/bin/env bash
# Shared helpers for the release deployer.
set -euo pipefail

DEPLOY_ROOT="${DEPLOY_ROOT:-/var/www}"
KEEP_RELEASES="${KEEP_RELEASES:-5}"
DEPLOY_LOCK_TIMEOUT="${DEPLOY_LOCK_TIMEOUT:-300}"

log() { printf '[%s] %s\n' "$(date +%H:%M:%S)" "$*" >&2; }
die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

app_dir() { printf '%s/%s' "$DEPLOY_ROOT" "$1"; }

state_file_path() {
  local root="$1"
  printf '%s/.deploy_state' "$root"
}

require_app() {
  local app="${1:-}"
  [[ -n "$app" ]] || die "app name required"
  [[ "$app" =~ ^[a-z0-9][a-z0-9_-]{0,31}$ ]] || die "invalid app name: $app"
  [[ -d "$(app_dir "$app")/releases" ]] || die "no such app under $DEPLOY_ROOT: $app"
}

# One deploy/rollback at a time per app. Lock fd 9 held for the rest of the script.
lock_app() {
  local app="$1"
  exec 9>"$(app_dir "$app")/.deploy.lock"
  flock -w "$DEPLOY_LOCK_TIMEOUT" 9 || die "another deploy is already running for $app"
}

# Symlink swap that is atomic on the same filesystem.
swap_current() {
  local root="$1" target="$2" tmp
  tmp="$root/.current.$$"
  ln -sfn "$target" "$tmp"
  mv -Tf "$tmp" "$root/current"
}

# Validate that a directory is a real directory inside <root>/releases.
validate_release_dir() {
  local root="$1" dir="$2" releases_real target_real
  [[ -n "$dir" ]] || return 1
  [[ -d "$dir" ]] || return 1
  releases_real="$(readlink -f "$root/releases" 2>/dev/null || true)"
  target_real="$(readlink -f "$dir" 2>/dev/null || true)"
  [[ -n "$releases_real" && -n "$target_real" ]] || return 1
  [[ "$target_real" == "$releases_real/"* ]] || return 1
  return 0
}

# Atomically write deployment state key=value pairs without shell sourcing risks.
write_deploy_state() {
  local root="$1"
  local target_release="$2"
  local target_dir="$3"
  local previous_release="$4"
  local previous_dir="$5"
  local activated="$6"
  local rolled_back="$7"
  local rolled_back_to="$8"
  local phase="$9"
  local state_file tmp_file

  state_file="$(state_file_path "$root")"
  tmp_file="${state_file}.tmp.$$"

  {
    printf 'target_release=%s\n' "$target_release"
    printf 'target_dir=%s\n' "$target_dir"
    printf 'previous_release=%s\n' "$previous_release"
    printf 'previous_dir=%s\n' "$previous_dir"
    printf 'activated=%s\n' "$activated"
    printf 'rolled_back=%s\n' "$rolled_back"
    printf 'rolled_back_to=%s\n' "$rolled_back_to"
    printf 'phase=%s\n' "$phase"
    printf 'updated_at=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  } > "$tmp_file"

  mv -f "$tmp_file" "$state_file"
}

read_deploy_state_value() {
  local state_file="$1" want_key="$2" line key val
  [[ -f "$state_file" ]] || return 0
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ "$line" == *=* ]] || continue
    key="${line%%=*}"
    val="${line#*=}"
    if [[ "$key" == "$want_key" ]]; then
      printf '%s' "$val"
      return 0
    fi
  done < "$state_file"
}

run_hook() {
  local rel_dir="$1" name="$2" hook
  for hook in "$rel_dir/deploy/hooks/$name" "$rel_dir/deploy/hooks/$name.sh" \
              "$rel_dir/.deploy/hooks/$name" "$rel_dir/.deploy/hooks/$name.sh"; do
    if [[ -x "$hook" ]]; then
      log "hook: $(basename "$hook")"
      ( cd "$rel_dir" && "$hook" ) || die "hook failed: $hook"
      return 0
    fi
  done
  return 0
}
