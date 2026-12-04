# MEMORY.md — Architectural Observations & Design Preferences

*Working memory for successor models. Facts about how this codebase is built and why — not a changelog.*

## Architecture traits

- **Next.js (App Router) + Prisma + next-auth**, deployed as a standalone build to Hetzner (PM2, 14 services). Main app = `excellegacyrealtygroup.site` on :3210; sub-apps on their own ports behind one nginx.
- **Server actions + API routes coexist.** UI mutations mostly flow through `src/lib/actions/*` (server actions); `src/app/api/*` serves webhooks, MCP, exports, and external integrations. If you add a surface, follow whichever pattern its neighbors use.
- **Workspace tenancy chokepoint:** `requireWorkspaceAccess(session)` from `src/lib/workspace-access.ts`. Every DB-touching action module and export route must bind through it. The `tenancy-guard` + `realestatecrm-security` tests sweep for violations — they found two live IDORs on 2026-12-02 (`/api/leads/[id]/*`), so the sweeps are load-bearing, not ceremony.
- **Universal CRM is data-driven:** `src/lib/universal/sectors.ts` (17 sector packs — stages/templates/compliance/metrics per pack), `platform.ts` (16 languages incl. RTL). Adding a sector = adding a pack, not code. NOTE: public copy previously said "8 packs" in 5 places — keep copy counts sourced from the data, and if you write a number in prose, grep for drift.
- **MCP surface** (`/api/mcp`, server `agentcore-crm`): 11 tools, JSON-RPC 2024-11-05, all inputSchemas validated 2026-12-02. `apps/aicrm` sub-app has a drifted duplicate surface — reconciliation is a known open item.
- **Billing is deliberately disarmed** (`lead_only` mode). Enabling checkout is an owner decision (pricing ruling pending), never an engineering default.

## Verification & testing

- **Two test systems:** `tests/*.test.mts` (tracked, `node --test`, 205 tests) — source-scan + invariant style; and a lost untracked vitest suite (32 files) — see HANDOFF "TEST SUITE LOSS INCIDENT". Rule born from that loss: **every test is committed the session it is created.** Rebuild inventory lives in HANDOFF.
- **Never a false green.** A test that asserts a count must read the count from data (see the compliance-packs 8→17 lesson: I wrote a test from a stale brief, reality was 17).
- **Deploy gates** are real gates: typecheck → lint → build → package → ship → smoke (auth + tenant-zero dry run). `deploy-all.sh` is the orchestrator over tracked pieces only.

## Design preferences (established by consensus 2026-12-01/02)

- Feature freeze posture: new capability is owner-gated; dev lanes do "first-yes-survivable" work — demo reliability, dry runs, docs accuracy, pilot-blocking fixes.
- No dev-speak on customer surfaces (the sign-in card lesson). No unapproved prices anywhere in copy (canon: $150 consult, $500/$950/$1,900 setups, $59/$99 seats, Founding Pilot $500+$500/mo).
- Tooltips (INFO badges) on non-obvious UI; the Workflows page carries the biggest one.
- Nondestructive cleanup: archive, never delete. Backups are timestamped and pruned to newest-per-app on the server.

## Operational facts

- Break-glass creds live in `%TEMP%/prod-admin-email.txt` / `prod-admin-pw.txt` (never print; scripts read them at runtime). The site's admin login is `admin@excellegacyrealtygroup.site`.
- Deploy backups on Hetzner at `~/realestatecrm-deploy-*` (newest-per-app kept; the disk sits ~84% — monitor).
- The shared Edge CDP browser (:9222) is multi-lane territory — `scripts/muse-cdp.js` targets tabs explicitly; `scripts/cdp-console-audit.mjs` and `scripts/cdp-shots.mjs` are the QA tools (route discovery is drift-proof: derived from `src/app`).
- A concurrent "Protocol #336" (opencode) sync process shares this checkout — its working-tree churn shows up as modified files; leave its dirt alone, rebase your commits on top.

## [2026-12-02] Third untracked-file loss + the "stray copy" trap (docs path confusion)
docs/smoke-results/ proof packs vanished again (3rd sync-process cleanup of untracked files). NEW root-cause twist: session edits to "docs/DEPLOY.md" succeeded all along against a STRAY UNTRACKED COPY while the tracked governance file is root DEPLOY.md — the notes silently died with the stray. HARDENED RULE: before editing any doc, verify it is TRACKED (`git ls-files <path>`) — editing an untracked copy feels identical but the work evaporates on the next cleanup. Proof packs regenerated and committed same-turn (isolation 6/6 HOLD, dry run 29/29).
