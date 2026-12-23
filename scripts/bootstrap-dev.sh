#!/usr/bin/env bash
# Bootstrap lingkungan pengembangan SISTLABUM dari clone bersih.
# Idempoten: aman dijalankan berulang. Tidak menyentuh file yang sudah ada.
#
# Usage:
#   scripts/bootstrap-dev.sh                 # env + dependensi
#   scripts/bootstrap-dev.sh --env-only      # hanya file env (tanpa install)
#
# Yang dihasilkan (semuanya di-.gitignore, jadi tidak ikut repo):
#   apps/api/.env          dari apps/api/.env.example + APP_KEY baru
#   apps/web/.env.local    dari apps/web/.env.example + nilai dev wajib
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

ENV_ONLY=0
[[ "${1:-}" == "--env-only" ]] && ENV_ONLY=1

say() { printf '\n\033[1m%s\033[0m\n' "$*"; }
info() { printf '  %s\n' "$*"; }

# BSD sed (macOS) and GNU sed use different syntax for in-place edits.
replace_in_file() {
  local expression="$1"
  local file="$2"
  if sed --version >/dev/null 2>&1; then
    sed -i "$expression" "$file"
  else
    sed -i '' "$expression" "$file"
  fi
}

# ---------------------------------------------------------------- backend env
say "1/4 Env backend (apps/api/.env)"
if [[ -f apps/api/.env ]]; then
  info "sudah ada — tidak diubah"
else
  cp apps/api/.env.example apps/api/.env
  info "dibuat dari apps/api/.env.example"
fi

# --------------------------------------------------------------- frontend env
say "2/4 Env frontend (apps/web/.env.local)"
if [[ -f apps/web/.env.local ]]; then
  info "sudah ada — tidak diubah"
else
  cp apps/web/.env.example apps/web/.env.local
  info "dibuat dari apps/web/.env.example"
fi

# next.config menolak build production bila ADMIN_LOGIN_PATH masih default.
# Untuk pengembangan lokal, isi nilai contoh bila masih kosong.
if grep -qE '^ADMIN_LOGIN_PATH=\s*$' apps/web/.env.local 2>/dev/null; then
  replace_in_file 's|^ADMIN_LOGIN_PATH=\s*$|ADMIN_LOGIN_PATH=/admin-masuk|' apps/web/.env.local
  info "ADMIN_LOGIN_PATH diisi /admin-masuk (dev)"
fi
if grep -qE '^ADMIN_GATEWAY_SECRET=\s*$' apps/web/.env.local 2>/dev/null; then
  SECRET="$(openssl rand -hex 32 2>/dev/null || head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  replace_in_file "s|^ADMIN_GATEWAY_SECRET=\s*$|ADMIN_GATEWAY_SECRET=${SECRET}|" apps/web/.env.local
  info "ADMIN_GATEWAY_SECRET dibuat acak (dev)"
fi

if [[ "$ENV_ONLY" == "1" ]]; then
  say "Selesai (--env-only). Langkah berikutnya: composer install & npm ci"
  exit 0
fi

# -------------------------------------------------------------- dependencies
# Wajib sebelum `artisan`: artisan butuh vendor/autoload.php.
say "3/4 Dependensi"
if [[ -d apps/api/vendor ]]; then
  info "apps/api/vendor sudah ada — composer install dilewati"
else
  ( cd apps/api && composer install --no-interaction --prefer-dist --no-progress )
fi

if [[ -d apps/web/node_modules ]]; then
  info "apps/web/node_modules sudah ada — npm ci dilewati"
else
  ( cd apps/web && npm ci --no-audit --no-fund )
fi

# ------------------------------------------------------------- APP_KEY backend
say "4/4 APP_KEY backend"
if grep -qE '^APP_KEY=\s*$' apps/api/.env 2>/dev/null; then
  ( cd apps/api && php artisan key:generate --force >/dev/null )
  info "APP_KEY dibuat"
else
  info "APP_KEY sudah terisi"
fi

cat <<'NEXT'

Selesai. Langkah berikutnya:

  # backend (butuh PostgreSQL aktif sesuai DB_* di apps/api/.env)
  cd apps/api && php artisan migrate

  # frontend
  cd apps/web && npm run dev        # http://localhost:3000

  # gerbang tes yang dipakai CI
  cd apps/api && php artisan test
  cd apps/web && npm run typecheck && npm run lint && npx vitest run

Jalankan ulang skrip ini kapan saja; file yang sudah ada tidak akan ditimpa.
NEXT
