# DEPLOY.md — Deployment & Environment (2026-12-02)

_Single source of truth for shipping this product. The old untracked `deploy-all.sh` was rebuilt (`6a9ea3a`) over tracked pieces only — if this doc and a script disagree, fix the doc._

## Topology

| Piece                                                    | Where                                     | Port   | Process                      |
| -------------------------------------------------------- | ----------------------------------------- | ------ | ---------------------------- |
| Main app (excellegacyrealtygroup.site)                   | Hetzner `/var/www/excellegacyrealtygroup` | 3210   | PM2 `excellegacyrealtygroup` |
| leadg                                                    | `/var/www/leadg`                          | 3211   | PM2 `leadg`                  |
| foreclosure                                              | `/var/www/foreclosure`                    | 3212   | PM2 `foreclosure`            |
| contentplanner                                           | `/var/www/contentplanner`                 | 3213   | PM2 `contentplanner`         |
| media-workflow                                           | `/var/www/media-workflow`                 | 3214   | PM2 `media-workflow`         |
| legacyleads (frontend, basePath `/legacyleads` v0.67.95) | `/var/www/legacyleads`                    | 3215   | PM2 `legacyleads`            |
| contentplanner-api                                       | `/var/www/contentplanner-api`             | 3216   | PM2 `contentplanner-api`     |
| legacyleads-api                                          | `/var/www/legacyleads-api`                | 3217   | PM2 `legacyleads-api`        |
| aicrm                                                    | `/var/www/aicrm`                          | 3218   | PM2 `aicrm`                  |
| leadcaller                                               | `/var/www/leadcaller`                     | 3219   | PM2 `leadcaller`             |
| prototype                                                | `/var/www/prototype`                      | 3221   | PM2 `prototype`              |
| prototype-api                                            | —                                         | 3012   | PM2 `prototype-api`          |
| nginx                                                    | —                                         | 80/443 | TLS via Let's Encrypt        |

_Port map corrected 2026-12-06 (v0.67.95) against live `pm2 ls` + `ss` truth: the previous table drifted
from reality across 8 rows (only main/leadg/foreclosure were right). The nginx mount ↔ port pairs were
always correct live; the doc was the stale artifact. Each Next sub-app is basePath'd to its nginx mount
(`/leadg`, `/foreclosure`, `/contentplanner`, `/legacyleads`, `/aicrm`, `/leadcaller`) — `tests/subapp-mounts.test.mts`
pins that pairing._

Database: SQLite file `prisma/dev.db` at the absolute server path (`.env` rewritten by `deploy.sh`). Redis is optional — media-workflow/legacyleads brokers degrade gracefully without it.

## The pipeline (main app)

```bash
npm run build                  # gates: npx tsc --noEmit && npx eslint . && build - ALL HARD (v0.67.84)
                               # (deploy-all.sh runs these plus the version-truth gate and the TEST GATE
                               #  below, in order: version-truth -> tsc -> lint -> build -> test-gate)
python deploy/package-v3.py    # packs .next/standalone → deploy-v3.tar.gz (~114 MB)
scp deploy-v3.tar.gz deploy/deploy.sh hetzner:/tmp/
ssh hetzner "bash /tmp/deploy.sh"   # untar, fix Prisma symlink + DATABASE_URL, pm2 restart, verify /api/auth/session
```

Or the orchestrator: `bash deploy/deploy-all.sh main | all | <app>` (gates → package → ship → smokes; `SKIP_GATES=1` for emergencies). Per-app: `deploy/package-<app>.py` + `deploy/deploy-<app>.sh` (same `/tmp/deploy-<app>.tar.gz` convention).

### Test gate & the deterministic test harness (v0.67.86–87)

The live-server tests (money-paths, e2e-api) SKIP silently when no app is reachable, and a **dev server
races lazy recompiles** into migrating framework 500s — so `npm test` against anything ad-hoc is not
evidence. Two rules:

1. **Local runs**: `npm run build && npx next start -p 3000`, then `TEST_BASE_URL=http://localhost:3000 npm test`
   (production mode = no lazy compilation = deterministic; dev mode is not).
2. **Deploy chain**: `deploy/test-gate.sh` (runs automatically inside `deploy-all.sh` after the build gate,
   fail-closed) spins up a throwaway production-mode server on `TEST_GATE_PORT` (default 3105), waits for
   readiness, runs the FULL suite against it, and tears it down. A green deploy therefore proves 288 tests,
   not just compilation.

## Post-deploy verification (never skip)

```bash
node deploy/verify-live-prod.mjs       # unapproved-price guard + billing disarm + mounts
node deploy/smoke-auth.mjs             # auth surface against prod
node deploy/tenant-zero-dry-run.mjs    # 29-flow pilot walkthrough — must be 29/29
node deploy/isolation-probe.mjs        # cross-tenant negative probes — must be 6/6 HOLD
node scripts/cdp-console-audit.mjs     # full-site console sweep (needs Edge CDP :9222)
```

The first four probes run automatically via `deploy/deploy-all.sh`'s smoke step; the console sweep is
run on demand (needs a live Edge on :9222) and its results persist to `scripts/cdp-console-audit.results.json`.
First four are tracked in `docs/smoke-results/` after each proof run
(commit them — untracked files here have been lost to a sync process twice).

**Rollback:** restore the pre-deploy snapshot on the server (see
`~/realestatecrm-deploy-*` backups), then `pm2 restart all`.

**Release tag:** after a successful deploy, tag the release commit:
`git tag -a vX.Y.Z <commit> -m "X.Y.Z"` and `git push origin vX.Y.Z`.
(Tags were absent for v0.61–v0.67; v0.67.52 is the first under this
convention.)

## Credentials & secrets

- **Break-glass admin:** `%TEMP%/prod-admin-email.txt` + `%TEMP%/prod-admin-pw.txt` (Windows), read by smoke/seed scripts at runtime. Never print, never commit, never type into pages (cookie injection only).
- App secrets live in each deployment's `.env` on the server (DeepSeek/VAPI/Twilio/etc. preserved across deploys by `deploy-*.sh` — deliberately, so keys survive).
- Provider keys are owner-gated (`docs/OWNER_DECISIONS.md`); billing ships disarmed.

## Backups & disk

- Deploy backups: `~/realestatecrm-deploy-YYYYMMDDTHHMMSS` (newest per app kept; `deploy/prune-deploy-backups.sh`).
- Legacy dirs `~/realestatecrm-backup` + `~/.old-excellegacyrealtygroup-20261128` exist from pre-migration; disk sits ~84% (11–13G free) — prune policy is an owner item.

## Environment quirks (learned the hard way)

- Prisma Turbopack symlink must point at `client` — `deploy.sh` fixes it every deploy; don't "clean it up".
- `next-auth` v4 beta rejects `NEXTAUTH_URL` on Vercel builds but requires it at runtime on the server — `DEPLOY_GUARD: keep NEXTAUTH_URL set` is a code constant for a reason.
- The console audit's route discovery treats Next.js route groups `(x)` as transparent — don't reintroduce the bug where the audit claimed "11/11 clean" while missing 52 pages.

## Repairing a gutted `node_modules` (registry-TLS silent drop)

Symptom: `next build` fails with `Module not found: Can't resolve 'next/font/google/target.css'` or
`File not found: .../dist/server/capsize-font-metrics.json` even though `node_modules/next` looks installed.
Root cause (observed 2026-12-02): npm's node-based TLS stack gets `ERR_SSL_TLSV1_ALERT_PROTOCOL_VERSION`
from the registry and installs silently drop files. `next@16.2.6` was missing 32 files (app-page runtime
bundles, babel bundle, resvg.wasm, capsize-font-metrics.json).

Repair procedure (curl bypasses the broken node TLS layer):

```bash
# 1. Fetch the pristine tarball for the EXACT installed version
curl -o /tmp/next-X.Y.Z.tgz https://registry.npmjs.org/next/-/next-X.Y.Z.tgz
# 2. Diff pristine file list vs installed tree
tar tzf /tmp/next-X.Y.Z.tgz | sed 's|^package/||' | grep -v '/$' | sort > /tmp/pristine.txt
(cd node_modules/next && find . -type f | sed 's|^\./||' | sort) > /tmp/installed.txt
comm -23 /tmp/pristine.txt /tmp/installed.txt > /tmp/missing.txt
# 3. Restore every missing file
mkdir -p /tmp/repair && tar xzf /tmp/next-X.Y.Z.tgz -C /tmp/repair $(sed 's|^|package/|' /tmp/missing.txt | tr '\n' ' ')
cp -r /tmp/repair/package/. node_modules/next/
```

The same technique works for any silently gutted package: diff against the pristine registry tarball
fetched with curl, restore only what's missing (never overwrite a working install wholesale).
