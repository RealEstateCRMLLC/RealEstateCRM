# deploy/archive — legacy one-off scripts (kept, not deleted)

Historical debugging/verification one-offs, superseded by the live tooling:

- auth probing → `deploy/smoke-auth.mjs` + `scripts/cdp-console-audit.mjs`
- flow testing → `deploy/tenant-zero-dry-run.mjs` (29-flow pilot walk)
- verification → `deploy/verify-live-prod.mjs`, `deploy/health-check-all.sh`
- packaging → `deploy/package-v3.py` + per-app packagers

Archived 2026-12-02 per the nondestructive-cleanup rule. Do not wire these back into pipelines; they encode pre-migration assumptions.

### Second-pass archival (2026-12-02, "non-destructive cleanup" continued)
12 zero-reference one-timers moved (reference-checked against DEPLOY/TODO/MEMORY/HANDOFF/docs + all deploy & smoke scripts first):
- 5 nginx site-adders (foreclosure, leadg, legacyleads, legacyleads-api, media-workflow)
- fix-db-url.sh, check-uis.sh, health-check-all.sh, final-verify.sh, test-subservices.sh
- create-chat-tables.js/.sql (one-time chat-table migration)
Left in place deliberately (still referenced): add-all/contentplanner/leadcaller nginx adders, swap-safe.sh, package-v3.py (DEPLOY.md manual path).
