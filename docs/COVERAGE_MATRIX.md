# E2E Coverage Matrix (dual-agent audit deliverable)

Local = Edge CDP :9222 runs from this workspace. Muse.ai = Bobbi's internal-browser
sweep (dispatch blocked on the iframe-encapsulated side-chat nav — open the
RealEstateCRM side chat in a Bobbi tab to enable). Fill the Muse.ai column on
that sweep; cross-verify any discrepancy per the E2E directive.

## Surface coverage (2026-12-02)

| Surface | Local Edge CDP | Muse.ai | Evidence |
|---|---|---|---|
| Public pages (14: /, portal, universal, trust-*, auth, workflows/*, /site/agent-*) | PASS | pending | console-audit 66/66, avg 2650ms |
| Authed dashboard (52 pages) | PASS | pending | console-audit 66/66 (cookie login) |
| Auth/session surface (36 unauth 401s + break-glass login + provider honesty) | PASS | pending | smoke-auth ALL PASSED |
| Pilot functional flows (29: leads, listings, offers, compliance, trust, AI, marketing…) | PASS | pending | tenant-zero dry run 29/29 |
| Cross-tenant isolation (6 adversarial probes) | PASS | pending | isolation-probe 6/6 HOLD |
| Pricing truth / billing disarm / export guard / submodule mounts | PASS | pending | verify-live-prod ALL PASSED |
| MCP surface (11 tools, /api/mcp + aicrm SSE) | PASS | pending | smoke-auth + suite (aicrm-mcp-schema) |
| Sub-app loop-test sessions (aicrm/leadcaller/leadg/foreclosure) | SKIP (secret) | pending | needs %TEMP%/subtest-pw.txt |
| (websites)/[domain] custom-domain sites | not enumerable | not enumerable | dynamic registry TODO |
| DB-managed /site/[slug] landing pages | not enumerable | not enumerable | dynamic registry TODO |

## Console & runtime errors
None on either audited surface (66/66 clean, 0 console, 0 exceptions, 0 network).

## Known functional/UX defects (P2, owner-queued)
- Public page chrome i18n gap (dictionary complete, page copy hardcoded) — TODO.
- robots.txt disallows /workflows (public marketing) — owner call.
- /site/* + [domain] pages absent from sitemap.xml — dynamic registry TODO.

## Prioritized fix plan
P0: none open.
P1: none open (the agent-seat metadata P1 shipped in v0.67.53).
P2: the items above + the queued product calls in docs/OWNER_DECISIONS.md.
