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

# v0.67.113: deterministic test-gate admin creds. The universal dev admin is
# enabled ONLY when AUTH_UNIVERSAL_ADMIN_PASSWORD is set in the SERVER env
# (src/lib/auth.ts); the live tests log in as that admin. The gate server also
# loads .env via Next (already-set shell vars win, .env fills gaps) while the
# test process never loads .env — so when .env carries a rotated value and the
# shell has none, the server expects the .env secret and the test sends the
# 'admin123' fallback: every money-paths live test 401'd (2026-12-08).
# Pin BOTH processes to one throwaway test-only value right here.
# BOTH fields matter: .env also carries AUTH_UNIVERSAL_ADMIN_EMAIL, and the
# suite logs in as the hardcoded admin@excellegacyrealtygroup.site — an
# identifier mismatch 401s just like a wrong password (2026-12-08, second
# failure after the password pin: .env's email overrode the default in
# auth.ts). Pin the email to the exact address the suite sends.
export AUTH_UNIVERSAL_ADMIN_EMAIL="admin@excellegacyrealtygroup.site"
export AUTH_UNIVERSAL_ADMIN_PASSWORD="test-gate-admin"

step() { echo -e "\033[1;36m== $1\033[0m"; }
ok()   { echo -e "\033[1;32m✓ $1\033[0m"; }
fail() { echo -e "\033[1;31m✗ $1\033[0m" >&2; exit 1; }

# Fail-closed preconditions.
[ -f .next/BUILD_ID ] || fail "no .next build found — run 'npm run build' first (test gate runs post-build)"
command -v node >/dev/null || fail "node not found"
# v0.67.115: port-squatter check. A stale gate server (from a killed run) kept
# :3105 occupied; the fresh `next start` died on EADDRINUSE while readiness
# passed against the ZOMBIE — and the suite tested a process booted without
# this script's pinned creds (admin login 401s that looked like env bugs).
# v0.67.123: self-recovery for the recurring stale gate server. v0.67.115 DETECTED
# the squatter but left a human to kill it by hand — it kept coming back (a hard-killed
# run orphans its `next start` child, which then holds the port and fails every later
# deploy with EADDRINUSE-that-looks-like-an-env-bug). So: if the gate port is busy,
# try to reclaim it — but ONLY when the squatter is verifiably OUR OWN gate server
# (command line is `next start -p <PORT>`). Anything else on the port is unknown and we
# still fail closed below; we never kill a process we can't identify as our own.
if curl -s -o /dev/null --max-time 3 "${BASE_URL}/api/auth/providers" 2>/dev/null; then
	reclaimed=0
	for pid in $(netstat -ano 2>/dev/null | grep ":${PORT}[[:space:]]" | grep LISTENING | awk '{print $NF}' | sort -u); do
		# Resolve the pid's command line (Windows: CIM; POSIX: ps). Empty if unknown.
		cmd=$(powershell -NoProfile -Command "(Get-CimInstance Win32_Process -Filter \"ProcessId=$pid\").CommandLine" 2>/dev/null || ps -p "$pid" -o args= 2>/dev/null)
		case "$cmd" in
			*"next"*"start"*" -p ${PORT}"*|*"next"*"start"*"-p ${PORT}"*|*"next"*"start"*"-p${PORT}"*)
				echo "  reclaiming gate port :${PORT} — killed stale gate server PID $pid"
				powershell -NoProfile -Command "Stop-Process -Id $pid -Force" 2>/dev/null || kill -9 "$pid" 2>/dev/null || true
				reclaimed=1
				sleep 1
				;;
		esac
	done
	[ "$reclaimed" = 1 ] && ok "reclaimed stale gate server on :${PORT}"
fi
# Fail-closed terminal check: after any recovery attempt the port must be free.
if curl -s -o /dev/null --max-time 3 "${BASE_URL}/api/auth/providers" 2>/dev/null; then
	fail "something is ALREADY LISTENING on :${PORT} (not a recognisable stale gate server) — kill it first: this gate only trusts a server it starts itself"
fi

step "test-gate: production-mode server on :${PORT}"

# Throwaway production server (its own port so it never fights the :3000 dev harness).
# v0.67.116: run next as a DIRECT node child — `npx next start` wraps the real
# server in an npx shim, and killing the shim orphans the grandchild, which then
# squats :3105 as an invisible zombie that later gates happily tested instead
# of their own server (the real root cause of the 401 saga, v0.67.115).
SERVER_LOG="${TMPDIR:-/tmp}/test-gate-server.log"
node node_modules/next/dist/bin/next start -p "${PORT}" >"${SERVER_LOG}" 2>&1 &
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
