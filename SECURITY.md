# Security

## Reporting

Report vulnerabilities privately to the repository owner (RealEstateCRMLLC).
Do not open public issues for exploitable findings.

## Fixed vulnerabilities (2026-12-02 security audit)

All were found during the autonomous 2026-12-02 audit, fixed, tested, and
deployed to production (v0.67.47 through v0.67.52). None were known to be
exploited.

| #   | Severity | Issue                                                                                                                          | Fix                                                                             |
| --- | -------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- |
| 1   | High     | IDOR: `/api/leads/[id]/read` POST acted on any lead ID, cross-workspace (unauthenticated mark-read)                            | Workspace scoping via `getRequestContext()`; 404 outside scope; regression test |
| 2   | High     | IDOR: `/api/leads/[id]/qualification` POST let any caller move any deal stage, cross-workspace                                 | Same scoping fix + regression test                                              |
| 3   | High     | API-key vault accepted writes from ANY signed-in session (000-customer could read the vault's instructions and alter API keys) | Admin-role gate (403 for non-admin) + regression test                           |
| 4   | Medium   | Public lead-capture endpoint had no rate limit and leaked internal error strings                                               | IP rate limit + generic error body                                              |
| 5   | Medium   | Referral creation accepted foreign record/agent IDs (referencing other workspaces' records)                                    | Record/agent ownership validation                                               |
| 6   | Medium   | Saved-search contact attach matched by bare email across workspaces                                                            | Workspace-scoped matching                                                       |

Plus the retroactive isolation hardening from the 2026-12-01 audit: 12 shared
tables were missing Prisma `@@map` entries while raw SQL was already
workspace-scoped — the data layer silently dropped every tenant filter (fix
deployed v0.67.26; six further tables completed v0.67.28).

## Standing controls

- **Cross-tenant isolation probe** (`deploy/isolation-probe.mjs`) runs on
  every deploy — six adversarial probes (contacts, notes, rate limits,
  redirect-tid trust) must all return HOLD.
- **Unapproved-price guard** (`deploy/verify-live-prod.mjs`) fails any deploy
  whose public HTML contains unapproved SKU/price strings.
- **Workspace guards on raw SQL**: literal-prefixed `prisma.$queryRaw` (no
  untagged `queryRawUnsafe`), tenant-checklist CI test, per-route regression
  tests (verified by scripted repo scan, 2026-12-02).
- **Role gates** on admin surfaces (pricing editor, API-key vault) —
  cross-role probes preserved in `deploy/tenant-zero-dry-run.mjs` and
  `deploy/smoke-auth.mjs`.
- **Public capture verified caller-scoped** (2026-12-02 review verification):
  `POST /api/leads` derives workspace/user from the session via
  `requireWorkspaceAccess` — no caller-controlled workspaceId exists in the
  route (a review advisory suggesting otherwise was stale/mismapped; this
  note exists so the claim is not re-chased).
