# DEPLOY.md — Deployment & Environment (2026-12-02)

_Single source of truth for shipping this product. The old untracked `deploy-all.sh` was rebuilt (`6a9ea3a`) over tracked pieces only — if this doc and a script disagree, fix the doc._

## Topology

| Piece                                  | Where                                     | Port   | Process                      |
| -------------------------------------- | ----------------------------------------- | ------ | ---------------------------- |
| Main app (excellegacyrealtygroup.site) | Hetzner `/var/www/excellegacyrealtygroup` | 3210   | PM2 `excellegacyrealtygroup` |
| leadg                                  | `/var/www/leadg`                          | 3211   | PM2 `leadg`                  |
| foreclosure                            | `/var/www/foreclosure`                    | 3212   | PM2 `foreclosure`            |
| aicrm                                  | `/var/www/aicrm`                          | 3213   | PM2 `aicrm`                  |
| contentplanner                         | `/var/www/contentplanner`                 | 3214   | PM2 `contentplanner`         |
| contentplanner-api                     | `/var/www/contentplanner-api`             | 3215   | PM2 `contentplanner-api`     |
| legacyleads                            | `/var/www/legacyleads`                    | 3217   | PM2 `legacyleads`            |
| legacyleads-api                        | `/var/www/legacyleads-api`                | 3222   | PM2 `legacyleads-api`        |
| media-workflow                         | `/var/www/media-workflow`                 | 3216   | PM2 `media-workflow`         |
| leadcaller                             | `/var/www/leadcaller`                     | 3218   | PM2 `leadcaller`             |
| prototype                              | `/var/www/prototype`                      | 3219   | PM2 `prototype`              |
| prototype-api                          | —                                         | —      | PM2 `prototype-api`          |
| nginx                                  | —                                         | 80/443 | TLS via Let's Encrypt        |

Database: SQLite file `prisma/dev.db` at the absolute server path (`.env` rewritten by `deploy.sh`). Redis is optional — media-workflow/legacyleads brokers degrade gracefully without it.

## The pipeline (main app)

```bash
npm run build                  # gates: also run npx tsc --noEmit && npx eslint .
python deploy/package-v3.py    # packs .next/standalone → deploy-v3.tar.gz (~114 MB)
scp deploy-v3.tar.gz deploy/deploy.sh hetzner:/tmp/
ssh hetzner "bash /tmp/deploy.sh"   # untar, fix Prisma symlink + DATABASE_URL, pm2 restart, verify /api/auth/session
```

Or the orchestrator: `bash deploy/deploy-all.sh main | all | <app>` (gates → package → ship → smokes; `SKIP_GATES=1` for emergencies). Per-app: `deploy/package-<app>.py` + `deploy/deploy-<app>.sh` (same `/tmp/deploy-<app>.tar.gz` convention).

## Post-deploy verification (never skip)

```bash
node deploy/verify-live-prod.mjs       # unapproved-price guard + billing disarm + mounts
node deploy/smoke-auth.mjs             # auth surface against prod
node deploy/tenant-zero-dry-run.mjs    # 29-flow pilot walkthrough — must be 29/29
node deploy/isolation-probe.mjs        # cross-tenant negative probes — must be 6/6 HOLD
node scripts/cdp-console-audit.mjs     # full-site console sweep (needs Edge CDP :9222)
```

All four probes run automatically via `deploy/deploy-all.sh`'s smoke step.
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
