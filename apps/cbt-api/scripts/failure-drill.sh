#!/usr/bin/env bash
set -Eeuo pipefail

# BE-CBT-09 failure drill. It intentionally runs without DB/OIDC credentials
# and never touches production. Override CBT_DRILL_PORT only for a local port.
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BIN="${CBT_API_BIN:-${ROOT_DIR}/target/release/sistlabum-cbt-api}"
PORT="${CBT_DRILL_PORT:-18090}"
BASE_URL="http://127.0.0.1:${PORT}"

if [[ ! -x "${BIN}" ]]; then
  echo "Binary tidak ditemukan: ${BIN}" >&2
  echo "Jalankan cargo build --release --offline terlebih dahulu." >&2
  exit 2
fi

cleanup() {
  if [[ -n "${PID:-}" ]] && kill -0 "${PID}" 2>/dev/null; then
    kill -TERM "${PID}" 2>/dev/null || true
    wait "${PID}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

CBT_BIND_ADDR="127.0.0.1:${PORT}" \
CBT_APP_ENV=test \
CBT_DATABASE_URL= \
CBT_OIDC_ISSUER= \
RUST_LOG=warn \
"${BIN}" >/tmp/sistlabum-cbt-failure-drill.log 2>&1 &
PID=$!

for _ in {1..30}; do
  if curl --silent --fail "${BASE_URL}/health" >/tmp/sistlabum-cbt-health.json; then
    break
  fi
  sleep 0.2
done

curl --silent --fail "${BASE_URL}/health" >/dev/null
ready_status="$(curl --silent --output /dev/null --write-out '%{http_code}' "${BASE_URL}/ready")"
if [[ "${ready_status}" != "503" ]]; then
  echo "Readiness fail-closed gagal: expected 503, got ${ready_status}" >&2
  exit 1
fi

kill -TERM "${PID}"
set +e
wait "${PID}"
exit_code=$?
set -e
if [[ "${exit_code}" -ne 0 && "${exit_code}" -ne 143 ]]; then
  echo "Proses gagal shutdown secara normal (exit ${exit_code})" >&2
  exit 1
fi
if kill -0 "${PID}" 2>/dev/null; then
  echo "Proses tidak berhenti setelah SIGTERM" >&2
  exit 1
fi

echo "Failure drill lulus: health 200, readiness 503 tanpa dependency, shutdown SIGTERM bersih."
