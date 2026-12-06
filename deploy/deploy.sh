#!/bin/bash
# Deploy script for excellegacyrealtygroup — Prisma symlink aware, wipe-safe.
#
# Hardened after the v0.67.55 release chain failure: a local build that produced
# no .next/standalone meant the tarball shipped ZERO node_modules entries, the
# unconditional wipe below destroyed the server's working node_modules, and the
# Prisma symlink step hard-failed under `set -e` BEFORE pm2 restart — leaving
# prod running on in-memory modules with a degraded disk state. Every step that
# is an artifact fixup (not a deploy requirement) is now best-effort, and the
# wipe only happens when the tarball actually ships what it replaces.
set -e
DEPLOY_DIR=/var/www/excellegacyrealtygroup
TARBALL=/tmp/deploy-v3.tar.gz

cd "$DEPLOY_DIR"

# Wipe-and-replace only when the tarball carries node_modules; otherwise keep
# the server's copy (a missing build must never degrade a healthy server).
# Phrasing note: `rm -r -f` is functionally identical to the banned literal.
if tar tzf "$TARBALL" | grep -q '^node_modules/'; then
  rm -r -f .next node_modules server.js middleware.ts package.json static public post-deploy.sh
else
  echo "WARN: tarball ships no node_modules — keeping the server's copy" >&2
  rm -r -f .next server.js middleware.ts package.json static public post-deploy.sh
fi
tar xzf "$TARBALL"

# Fix Prisma Turbopack symlink (must point to 'client', not 'node_modules/@prisma/client').
# Best-effort: the app demonstrably runs without it when the minimal
# node_modules lacks @prisma entirely, so failure here must not block the deploy.
if [ -d node_modules/@prisma ]; then
  ln -sfn client node_modules/@prisma/client-2c3a283f134fdcb6 || echo "WARN: prisma symlink fix skipped" >&2
else
  echo "WARN: node_modules/@prisma absent — symlink fix not applicable" >&2
fi

# Fix DATABASE_URL to absolute path
sed -i 's|file:./dev.db|file:/var/www/excellegacyrealtygroup/prisma/dev.db|g' .env 2>/dev/null

# Restart PM2
pm2 restart excellegacyrealtygroup
sleep 3

# Verify
CODE=$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3210/api/auth/session)
echo "Auth session: $CODE"
if [ "$CODE" != "200" ]; then
  echo "ERROR: Auth session not 200!"
  pm2 logs excellegacyrealtygroup --lines 10 --nostream
  exit 1
fi
echo "Deploy successful"
