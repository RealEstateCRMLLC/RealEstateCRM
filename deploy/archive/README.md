# deploy/archive — legacy one-off scripts (kept, not deleted)

Historical debugging/verification one-offs, superseded by the live tooling:
- auth probing → `deploy/smoke-auth.mjs` + `scripts/cdp-console-audit.mjs`
- flow testing → `deploy/tenant-zero-dry-run.mjs` (29-flow pilot walk)
- verification → `deploy/verify-live-prod.mjs`, `deploy/health-check-all.sh`
- packaging → `deploy/package-v3.py` + per-app packagers

Archived 2026-12-02 per the nondestructive-cleanup rule. Do not wire these back into pipelines; they encode pre-migration assumptions.
