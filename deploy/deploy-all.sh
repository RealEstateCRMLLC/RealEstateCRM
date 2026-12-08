#!/bin/bash
# deploy-all.sh — one-path deploy orchestrator for excellegacyrealtygroup (Hetzner).
#
# Rebuilt 2026-12-02 after the original (untracked) orchestrator was lost in a
# working-tree wipe. Composes only TRACKED pieces:
#   gates   → tsc + eslint + npm run build
#   package → deploy/package-v3.py (main) or deploy/package-<app>.py (sub-apps)
#   ship    → scp tarball + server-side deploy script to /tmp, run remotely
#   smokes  → deploy/smoke-auth.mjs, deploy/tenant-zero-dry-run.mjs against prod
#
# Usage:
#   bash deploy/deploy-all.sh main      # main app only (the common case)
#   bash deploy/deploy-all.sh <app>     # one sub-app (e.g. leadg)
#   bash deploy/deploy-all.sh all       # main + every packaged sub-app
#   SKIP_GATES=1 bash deploy/deploy-all.sh main   # skip gates (emergency deploys)
#
# Convention (verified against the tracked scripts): packagers write
# deploy-<app>.tar.gz (main = deploy-v3.tar.gz); server scripts untar
# /tmp/deploy-<app>.tar.gz (main = /tmp/deploy-v3.tar.gz).
set -euo pipefail

# v0.67.120: keep the workstation responsive. Priority is inherited on Windows,
# so dropping THIS shell to BelowNormal throttles every heavyweight child it
# spawns (next build, the live test suite, smokes) in one shot — matching
# start-all.bat, which already launches the 12 local services at /belownormal.
# Fail-open: priority is comfort, not correctness — never block a deploy on it.
# ($$ expands to this script's bash PID before PowerShell sees the command.)
powershell -NoProfile -Command "try { (Get-Process -Id $$).PriorityClass = 'BelowNormal' } catch {}" 2>/dev/null || true

SCOPE="${1:-main}"
HOST="hetzner"
MAIN_TARBALL="deploy-v3.tar.gz"

step() { echo "==> $*"; }
ok() { echo "✓ $*"; }

# ---- gates -----------------------------------------------------------------
if [ "${SKIP_GATES:-0}" != "1" ]; then
	step "GATES"
	# Version truth: VERSION.md, package.json, and CHANGELOG top entry must
	# agree. Mechanized after the v0.67.43–0.67.51 drift (package.json silent
	# for 8 releases while VERSION.md advanced).
	VER_MD=$(head -1 VERSION.md | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')
	VER_PKG=$(node -p "require('./package.json').version")
	VER_LOG=$(grep -oE '^## v[0-9]+\.[0-9]+\.[0-9]+' CHANGELOG.md | head -1 | grep -oE '[0-9]+\.[0-9]+\.[0-9]+')
	if [ "$VER_MD" != "$VER_PKG" ] || [ "$VER_MD" != "$VER_LOG" ]; then
		echo "✗ version drift: VERSION.md=$VER_MD package.json=$VER_PKG CHANGELOG=$VER_LOG" >&2
		exit 1
	fi
	ok "version truth ($VER_MD)"
	npx tsc --noEmit && ok "typecheck"
	# v0.67.84: lint is now a HARD gate (parity with tsc + build). The old soft
# fallback existed because eslint-plugin-react-hooks crashed locally and the
# repo-wide run crawled through node_modules.bak* archives. Both fixed:
# npm ci rebuilt the plugin cleanly, and eslint.config.mjs now ignores the
# backup trees. Verified: `npx eslint .` = ~1 min, 0 errors.
# v0.67.101: the warnings advisory ratchet is now ENFORCED (--max-warnings 0).
# The baseline was already 0/0 across 485 linted files, so this hardens the
# gate at zero cost; the package.json lint script carries the same flag so
# local runs and CI agree with the deploy gate.
npx eslint . --max-warnings 0 && ok "lint"
	# The build must HARD-FAIL the gate: v0.67.55 shipped a tarball with zero
	# node_modules because this line silenced a broken build to /dev/null and
	# kept going. Log to a file (the output is huge) but never swallow the exit.
	# v0.67.112: torn-build guard. The parallel lane SHARES this checkout — one
	# deploy passed its gates at v0.67.110 while the lane's bump landed mid-build
	# (the build log showed 0.67.111 and truncated output: a torn build). Snapshot
	# the tree identity (HEAD + worktree state) around the build and refuse to
	# ship if anything moved under us. md5sum of porcelain = dirty-file state.
	TREE0="$(git rev-parse HEAD) $(git status --porcelain | md5sum | cut -d' ' -f1)"
	if npm run build >"${TMPDIR:-/tmp}/build-gate.log" 2>&1; then ok "build"
	# v0.67.108: one-shot RETRY for the known Turbopack PostCSS loader-timeout
	# class ("PostCssTransformedAsset::process -> timeout while receiving message
	# from process"). Hit in two consecutive deploys; a plain immediate rebuild
	# passed both times — environmental (suspected the parallel lane building
	# concurrently and starving the loader subprocess), NOT code (tsc + lint are
	# green on the same tree). Bounded to exactly ONE retry and ONLY this failure
	# signature; any other build error, or the retry itself failing, hard-fails.
	elif grep -q "PostCssTransformedAsset" "${TMPDIR:-/tmp}/build-gate.log" && \
	     grep -q "timeout while receiving message" "${TMPDIR:-/tmp}/build-gate.log"; then
		echo "WARN: known Turbopack PostCSS loader-timeout flake — retrying build once" >&2
		if npm run build >"${TMPDIR:-/tmp}/build-gate.log" 2>&1; then ok "build (after 1 flake retry)"; else
			echo "ERROR: npm run build failed after retry — tail of log:" >&2
			tail -20 "${TMPDIR:-/tmp}/build-gate.log" >&2
			exit 1
		fi
	else
		echo "ERROR: npm run build failed — tail of log:" >&2
		tail -20 "${TMPDIR:-/tmp}/build-gate.log" >&2
		exit 1
	fi
	TREE1="$(git rev-parse HEAD) $(git status --porcelain | md5sum | cut -d' ' -f1)"
	if [ "$TREE0" != "$TREE1" ]; then
		echo "ERROR: tree moved mid-build (concurrent checkout activity) — torn build, NOT shipping. Re-run deploy on a stable tree." >&2
		exit 1
	fi
	ok "build tree-stable"
	# v0.67.87: formalized TEST GATE — the full live suite against a deterministic
	# production-mode server (see deploy/test-gate.sh). Previously `npm test` silently
	# SKIPPED the live tests when no app was running; now they are mandatory pre-ship.
	if bash deploy/test-gate.sh; then ok "test-gate (live suite)"; else
		echo "ERROR: test gate failed — live suite not green against production-mode server" >&2
		exit 1
	fi
else
	echo "==> GATES SKIPPED (SKIP_GATES=1)"
fi

deploy_main() {
	step "DEPLOY main app"
	python deploy/package-v3.py
	scp -q "$MAIN_TARBALL" "$HOST:/tmp/"
	scp -q deploy/deploy.sh "$HOST:/tmp/"
	ssh "$HOST" "bash /tmp/deploy.sh"
	ok "main app"
}

deploy_app() {
	local app="$1"
	step "DEPLOY $app"
	python "deploy/package-$app.py"
	scp -q "deploy-$app.tar.gz" "$HOST:/tmp/"
	scp -q "deploy/deploy-$app.sh" "$HOST:/tmp/"
	# $app is a client-side variable — expansion here is intentional.
	# shellcheck disable=SC2029
	ssh "$HOST" "bash /tmp/deploy-$app.sh"
	ok "$app"
}

smokes() {
	step "SMOKES (prod)"
	node deploy/verify-live-prod.mjs && ok "verify-live-prod (unapproved-SKU guard)"
	node deploy/smoke-auth.mjs && ok "smoke-auth"
	node deploy/tenant-zero-dry-run.mjs && ok "tenant-zero dry run"
	node deploy/isolation-probe.mjs && ok "isolation probe"
}

# ---- dispatch --------------------------------------------------------------
if [ "$SCOPE" = "main" ]; then
	deploy_main
	smokes
elif [ "$SCOPE" = "all" ]; then
	deploy_main
	for pkg in deploy/package-*.py; do
		app=$(basename "$pkg" .py)
		app="${app#package-}"
		# v3 = main (already done); standalone is an upstream helper, not an app.
		[ "$app" = "v3" ] && continue
		[ "$app" = "standalone" ] && continue
		[ -f "deploy/deploy-$app.sh" ] || continue
		deploy_app "$app"
	done
	smokes
elif [ -f "deploy/package-$SCOPE.py" ]; then
	deploy_app "$SCOPE"
else
	echo "Unknown scope: '$SCOPE' (use main | all | one of: $(find deploy -maxdepth 1 -name 'package-*.py' -printf '%f\n' | sed 's/^package-//;s/\.py$//' | grep -vE '^(v3|standalone)$' | tr '\n' ' '))"
	exit 1
fi

step "DONE ($SCOPE)"
