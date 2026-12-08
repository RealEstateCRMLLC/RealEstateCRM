#!/usr/bin/env bash
# deploy/test-gate.sh — v0.67.87: formalized production-mode TEST GATE.
#
# WHY: `npm test` against nothing (or against a dev server) is a silent trap —
# the live-server tests SKIP when the app is offline, and a dev server races
# lazy recompiles into migrating framework 500s (HANDOFF v0.67.86). This gate
# spins up a DETERMINISTIC production-mode server (no lazy compilation) on a
# dedicated port and runs the FULL suite against it. FAIL-CLOSED: a build
# without .next, a server that won't start, or any test failure fails the gate.
#
# Usage: bash deploy/test-gate.sh   (run after `npm run build`)
#   TEST_GATE_PORT=3105  — port for the throwaway server (default 3105)
#
# AUTHENTICATED SUITE (money-paths et al): needs AUTH_UNIVERSAL_ADMIN_PASSWORD in this
# shell — it is inherited by BOTH `next start` and `npm test` (no extra wiring needed).
# src/lib/auth.ts only enables the Universal-Admin login when this var is set, and the
# seed creates the admin user WITHOUT a passwordHash (no DB-password fallback). When the
# var is absent the authenticated tests SKIP with an explicit reason instead of failing,
# so a missing owner secret never blocks a deploy (task #2). When it is present, the
# suite runs fail-closed: a wrong password is a real 401 failure, not a skip.
set -euo pipefail
cd "$(dirname "$0")/.."

PORT="${TEST_GATE_PORT:-3105}"
BASE_URL="http://localhost:${PORT}"

step() { echo -e "\033[1;36m== $1\033[0m"; }
ok()   { echo -e "\033[1;32m✓ $1\033[0m"; }
fail() { echo -e "\033[1;31m✗ $1\033[0m" >&2; exit 1; }

# Fail-closed preconditions.
[ -f .next/BUILD_ID ] || fail "no .next build found — run 'npm run build' first (test gate runs post-build)"
command -v node >/dev/null || fail "node not found"

step "test-gate: production-mode server on :${PORT}"

# Throwaway production server (its own port so it never fights the :3000 dev harness).
SERVER_LOG="${TMPDIR:-/tmp}/test-gate-server.log"
npx next start -p "${PORT}" >"${SERVER_LOG}" 2>&1 &
SERVER_PID=$!
# Always tear the server down, pass or fail — nothing durable lives on :${PORT}.
trap 'kill "${SERVER_PID}" 2>/dev/null || true' EXIT

# Readiness: the app answers on its auth route (first hit compiles nothing — production).
READY=0
for _ in $(seq 1 30); do
  sleep 2
  if [ "$(curl -s -o /dev/null -w '%{http_code}' "${BASE_URL}/api/auth/providers" --max-time 5 2>/dev/null)" = "200" ]; then
    READY=1; break
  fi
done
[ "${READY}" = "1" ] || { tail -10 "${SERVER_LOG}" >&2; fail "test-gate server did not become ready on :${PORT}"; }
ok "server ready on :${PORT}"

step "test-gate: full suite against ${BASE_URL}"
if TEST_BASE_URL="${BASE_URL}" npm test; then
  ok "test gate PASSED"
else
  fail "test gate FAILED — suite not green against production-mode server"
fi
