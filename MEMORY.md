# MEMORY.md — Architectural Observations & Design Preferences

_Working memory for successor models. Facts about how this codebase is built and why — not a changelog._

## Architecture traits

- **Next.js (App Router) + Prisma + next-auth**, deployed as a standalone build to Hetzner (PM2, 15
  processes as of 2026-12-09's fleet audit: 13 realestatecrm-fleet + 2 fwber; live-audio runs
  outside PM2). Main app = `excellegacyrealtygroup.site` on :3210; sub-apps on their own ports behind one nginx.
- **Server actions + API routes coexist.** UI mutations mostly flow through `src/lib/actions/*` (server actions); `src/app/api/*` serves webhooks, MCP, exports, and external integrations. If you add a surface, follow whichever pattern its neighbors use.
- **Workspace tenancy chokepoint:** `requireWorkspaceAccess(session)` from `src/lib/workspace-access.ts`. Every DB-touching action module and export route must bind through it. The `tenancy-guard` + `realestatecrm-security` tests sweep for violations — they found two live IDORs on 2026-12-02 (`/api/leads/[id]/*`), so the sweeps are load-bearing, not ceremony.
- **Universal CRM is data-driven:** `src/lib/universal/sectors.ts` (17 sector packs — stages/templates/compliance/metrics per pack), `platform.ts` (16 languages incl. RTL). Adding a sector = adding a pack, not code. NOTE: public copy previously said "8 packs" in 5 places — keep copy counts sourced from the data, and if you write a number in prose, grep for drift.
- **MCP surface** (`/api/mcp`, server `agentcore-crm`): 11 tools, JSON-RPC 2024-11-05, all inputSchemas validated 2026-12-02. `apps/aicrm` sub-app has a drifted duplicate surface — the drift is now SPECIFIED in `docs/MCP_SURFACE.md`
  (7 shared, 2 semantic renames, 2 main-only, 3 aicrm-only); unification is post-pilot owner-gated work.
- **Billing is deliberately disarmed** (`lead_only` mode). Enabling checkout is an owner decision (pricing ruling pending), never an engineering default.
- **Money-path guardrails verified safe (2026-12-08, re-verify before any billing arm-up):** `isBillingCheckoutArmed()`
  is the code-level gate (armed ONLY when `BILLING_CHECKOUT_ENABLED=true`; a `STRIPE_SECRET_KEY` alone does not arm).
  Live prod probe: `GET /api/billing/checkout` -> `armed:false, stripeConfigured:false, mode:lead_only`; `POST` -> 403
  disarmed, no Stripe session created. No other charge surface bypasses the gate (no raw `stripe.charges` /
  `paymentIntents` / `checkout.sessions` calls anywhere in src/). `tests/billing.test.mts` locks the gate logic.
  **The money surface is safe to leave untouched until the owner arms it.**

## Verification & testing

- **Two test systems:** `tests/*.test.mts` (tracked, `node --test`, **308 tests / 306 pass across 73
  files as of v0.67.153**; was 288 @ v0.67.93) — source-scan + invariant style; and a lost untracked vitest suite (32 files) — see HANDOFF "TEST SUITE LOSS INCIDENT". Rule born from that loss: **every test is committed the session it is created.** Rebuild inventory lives in HANDOFF.
- **Never a false green.** A test that asserts a count must read the count from data (see the compliance-packs 8→17 lesson: I wrote a test from a stale brief, reality was 17).
- **Deploy gates** are real gates: version-truth → typecheck → lint → build → TEST GATE (full live suite vs a throwaway production-mode server) → package → ship → smoke (auth + tenant-zero dry run) + isolation probe. See DEPLOY.md. `deploy-all.sh` is the orchestrator over tracked pieces only.
- **E2E harness against deployed prod** (`scripts/cdp-*.mjs`): `cdp-console-audit.mjs` (authed route sweep, 76 routes),
  `cdp-probe-tab.mjs` (A/B repro), `cdp-click-tabs.mjs` (interactive tab clicks), `cdp-interact-audit.mjs` (66 interactions),
  `cdp-edge-state.mjs` (edge/validation-state battery — drives every number/text input with empty/zero/negative/junk
  values and scans for NaN/Infinity/undefined leaks; clean across calculators, campaigns, settings, legacyleads, agent-studio).
  Cookie-jar auth via break-glass creds. Under Git Bash run node scripts with `MSYS_NO_PATHCONV=1` or the `/path` args
  get mangled to `C:/Program Files/Git/...`. This is the only way to see client-side console/exception reality
  (prod is a minified standalone build with no source maps — stack offsets don't map to source).

## Gotchas (hard-won)

- **React #310 ("rendered more hooks than the previous render") class:** a redirected-navigation hydration race.
  Navigating to a legacy `redirect()` stub crashed the TARGET page 3/3, while direct `?tab=` was clean 3/3 — and a
  bare HTTP 307 also crashed it. The fix needed BOTH: HTTP-level `next.config.js` `redirects()` for the stubs AND
  `window.history.replaceState` (not `router.replace`) for in-app tab switches. `router.replace` on a tab click
  races a server re-render. Lesson: **a bug can have two independent triggers; fixing one isn't the fix.** Verify
  each trigger path separately (the A/B probe pattern).
- **Git Bash mangles `/path` CLI args** to `C:/Program Files/Git/...` — use `MSYS_NO_PATHCONV=1` for scripts taking paths.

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

## [2026-12-02] v0.67.84–93 campaign lessons (type-debt → gates → honesty passes)

- **RSC form-action serialization rule:** never `action={async (formData) => ...}` inline arrows on <form>
  in SERVER components — they are not compiled into server-action references and the RSC serializer dies
  at the client boundary ("Functions cannot be passed directly to Client Components", digest 1789005304).
  Use a module-level `'use server'` wrapper. Enforced by a guard test in hydration-determinism.test.mts.
- **Display helpers are TOTAL functions** (`src/lib/format-display.ts`): invalid input renders `'--'`,
  never throws — a RangeError in a server component takes down a whole page subtree. Class-killing rule,
  regression-pinned.
- **Redacted RSC error → diagnosis route:** production hides the message but includes a digest; the full
  stack lives in the server's PM2 error logs (`ssh hetzner`, ~/.pm2/logs/\*-error.log). Grep the digest.
- **Test determinism rule:** live tests must run against PRODUCTION-MODE (`next start`) servers — dev
  servers race lazy recompiles into migrating framework 500s. `deploy/test-gate.sh` enforces it fail-closed.
- **slug-as-id convention:** the workspace id IS the slug (`auth.ts` conflates `workspaceId ?? workspaceSlug`);
  Prisma queries must use `where: { id: slug }` — `Workspace.slug` does not exist (two 500s proved it).
- **Docs-anchor assertion rule:** every str.replace/re.sub into docs asserts `s.count(old) == 1` first —
  silent no-op edits left HANDOFF 50 versions stale once.
- **Validation-race rule:** never verify a change in parallel with the write it verifies (a check raced a
  restore and "reproduced" an already-fixed bug). Sequential, always.
- **Glob-escape trap:** eslint flat-config `files` globs treat `(`/`[` as metacharacters — escape
  `\(websites\)`, `\[domain\]` or the override silently matches nothing.
- **Audit tooling doctrine:** degradation-first but never false-green — dead evaluators mark pages
  UNVERIFIED, corrupt CDP frames flush pending calls instead of hanging, results persist to JSON for
  cross-run diffing. A label that fires on every run is a lie (the GAP→UNENUMERABLE fix).
- **Honest-UI doctrine:** decorative state (PartnerPermission flags) gets "saved but not enforced yet"
  labels rather than working-looking switches. Silent failures (`catch {}`, unchecked `res.ok`) are a bug
  class of their own.
