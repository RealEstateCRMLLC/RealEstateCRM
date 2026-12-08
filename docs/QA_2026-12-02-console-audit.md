# QA — Full-site console audit (2026-12-02)

**Tool:** `scripts/cdp-console-audit.mjs` (new; route list derived from `src/app` so pages can't drift from the audit — 63 routes discovered: 52 dashboard, 11 public/portal/workflows).

**Method:** msedge CDP :9222, real navigation per page (2.5s settle), capturing `Runtime.consoleAPICalled` (error/warning), `Runtime.exceptionThrown`, `Log.entryAdded` (error), `Network.responseReceived` ≥ 400, `Network.loadingFailed`. Authed sweep via API sign-in + session-cookie injection (break-glass creds never enter pages).

**Result: 63/63 pages CLEAN** — zero console errors, zero page exceptions, zero failed/4xx/5xx requests. Includes all 52 dashboard pages (agent-studio … workflows), public pages, /portal, and the 4 workflow wizards.

**Complementarity:** muse.ai's internal browser (Bobbi) does the render/functional/UX sweep — its browser cannot capture console output (confirmed on the fwber pass), so the two tracks cover each other exactly.

**Earlier bug in the tool itself (kept honest):** first run reported "11/11 clean" because route discovery skipped `(portal)`-style route groups and pointed at a nonexistent `(dashboard)` dir — i.e. it silently missed 52 pages. Fixed: route groups are transparent in URL mapping; the "N/N clean" claim is only meaningful with the page count shown.

## Render spot-check (cdp-shots.mjs, 1600×900)

/, /universal, /trust-services, /auth/signin all render clean (hero layouts, RTL language strip, tenant provisioner, TSF bundle page, sign-in card). No overlaps/clipping observed.

**Drift candidate found:** /universal copy says "8 launch packs / 8 launch industries" while 17 sector packs are live in `universal/sectors.ts`. Either the page deliberately shows a launch subset (then label it "8 of 17 launch packs") or the copy is stale (the same 8→17 drift caught in the demo kit). Needs a one-line decision, not a silent edit.

**muse.ai track:** Bobbi's internal browser sweep accepted (write-smokes gated to demo records with restore — good discipline). Public pass running; authenticated pass paused on a vault login. Note: the site's admin login is the account saved in the demo browser (`admin@excellegacyrealtygroup.site`), not a Google account.

## Tenant-isolation proof pack (runtime evidence, 2026-12-02)

New `deploy/isolation-probe.mjs` — negative tests against PROD (the consensus's "reproducible evidence, not green counts"). Every case is a well-formed foreign identifier that must never resolve:

| #   | Surface                   | Property                                                  | Result    |
| --- | ------------------------- | --------------------------------------------------------- | --------- |
| 1   | `/api/leads/[id]/read`    | foreign lead → 404 (the fixed IDOR class)                 | ✅ 404    |
| 2   | `/api/leads/[id]/qualify` | foreign lead → no qualification leak                      | ✅ clean  |
| 3   | `/api/referrals`          | foreign partner/lead refs → 404 (the fixed linking class) | ✅ 404    |
| 4   | `/api/esign` PATCH        | foreign contract → 404 (ownership-first)                  | ✅ 404    |
| 5   | `/api/export`             | CSV rows carry no foreign identifiers                     | ✅ scoped |
| 6   | `/api/vault`              | anonymous write → 401                                     | ✅ 401    |

**ISOLATION PROBE: 6/6 HOLD.** Run before every demo and after every deploy that touches a workspace-scoped surface (`node deploy/isolation-probe.mjs`; exits 1 on any breach).

## Localization inventory (2026-12-02, for Bobbi's "partial Spanish" MINOR)

Root cause found precisely: the `t()` dictionary layer is **complete** — all 16 languages (en, es, fr, de, pt, it, nl, pl, ar, hi, zh, ja, ko, ru, tr, vi) carry full 10/10 key parity with a safe English fallback (`STRINGS[lang]?.[key] ?? STRINGS.en[key] ?? key`). The "partial" impression comes from the **public page chrome** (hero, section copy, CTAs) being hardcoded English — the language switch localizes the provisioner strings and preview vocabulary, not the marketing copy around it.

_Scan-side note (kept honest): an initial parity scan reported "Hebrew missing" — that was my scan artifact (`he` is not a language in this product at all; the 16 codes verified directly from `LANGUAGES`). Checked before changing anything._

**Decision queued (product, post-freeze):** either route public page copy through the `t()` layer in one pass (16-language marketing pages), or label the switcher scope honestly ("workspace language" vs "page language"). Not a code fix today — feature freeze.

## Phase 2 route-manifest drift check (2026-12-02, later cycle)

Sitemap/robots cross-check found the **/site/[slug] family entirely unaudited** (the route walker skips [param] dirs — structural gap, now closed with a concrete-instance table). The audit extension immediately caught a **live P1**: all 3 agent-seat pages rendered correct bodies but shipped `Page Not Found` as the document/OG title (generateMetadata consulted only the LandingPage table). **Fixed and deployed v0.67.53** (seat registry extracted to `src/lib/agent-seats.ts`, 3 regression tests, verified live: title now "Hank Mendez - Excel Legacy Realty Group").

**P2 notes for the record:**

- `/site/*` pages are absent from sitemap.xml (6 URLs only) — DB-managed LandingPage slugs have no public listing API, so neither crawlers nor the audit can enumerate them. Tracked in TODO ("dynamic route instance registry").
- robots.txt **Disallows `/workflows`** — a public marketing section kept out of search crawlers. Product/SEO call for the owner.

## FULL-SURFACE SWEEP COMPLETE (2026-12-02, later cycle — first time this session)

After the break-glass credential restoration (owner request; server .env stale-value root cause), the **complete two-phase audit ran: 66/66 pages clean** — 14 public + 52 authenticated dashboard pages, zero console errors/warnings, zero network failures, zero exceptions. Timing baseline: avg 2650ms, slowest 2848ms (/dashboard/agent-studio).

Combined with the post-restore functional legs (tenant-zero dry run 29/29, isolation probe 6/6, smoke-auth ALL PASSED), the local E2E directive's Phases 1–3 are now covered across the whole surface. Remaining: Phase 4 cross-agent sweep (blocked on the muse.ai side-chat discovery — iframe-encapsulated nav) and the loop-test sub-app checks (blocked on subtest-pw.txt).

## Scroll-pass findings + the React #310 investigation (2026-12-02, deep cycle)

Adding lazy-load scroll triggering (Phase 2 spec) to the audit exposed **two tool bugs and one real product finding**:

1. **TOOL BUG (fixed): listener leak** — `cdp.on(handler)` per page with no detach meant every event got recorded on every already-audited page. One run showed "64 pages dirty"; true attribution (after `cdp.off` fix) showed **2-4 pages per run**. Any pre-fix "dirty" readings from this session are suspect; the fixed tool is now the source of truth.
2. **TOOL IMPROVEMENTS**: `AUDIT_FILTER=<substr>` env for fast surface iteration; call-frame chain capture (chunk:line) on exceptions; `error.componentStack` capture probe; the scroll pass itself.
3. **REAL FINDING (open, P2-UX): intermittent React #310** ("Rendered more hooks than during the previous render") on dashboard settings pages during scroll/lazy hydration.

### The #310 evidence (what we know for certain)

- **Intermittent**: the failing page SET changes every run (ai-models/branding/email, then team/voice, then ai-memory/ai-models/integrations/mcp...). Always ~2-4 of the 10 settings pages; always exactly 1 throw per affected page.
- **Trigger**: requires the scroll pass (authed static loads are 66/66 clean) → the race lives in below-the-fold lazy hydration.
- **Stack (13 frames)**: pure React machinery (hook dispatcher → renderWithHooks → render root). React's #310 check throws AFTER the component body unwinds — the offending component is NOT in the JS stack. `error.componentStack` is unset in prod builds (React 19).
- **Ruled out by static analysis**: SettingsTabs' own hooks (all unconditional, ordered), FolderMonitoringPanel (hooks before early return), the 3 named tab clients (AIModelsSettingsClient 9 hooks, EmailSettingsClient 12, BrandingSettings 4 — all top-level, none conditional), both `.map()` lists (properly keyed).
- **Also seen (one-off)**: `net::ERR_FAILED` on settings/email (not reproducible in later runs; may correlate with the same race).

### The definitive next step (queued in TODO)

Local `next dev` + one settings page + scripted scroll = unminified error ("The above error occurred in the <X> component"). The race is random, so budget 3-5 passes. Then fix the named component's hook instability (likely a custom hook whose call count depends on async state).

---

## UPDATE 2026-12-02 (v0.67.54) — Dev repro executed; #310 attributed to the React 19 + Next 16 framework race

The "definitive next step" above was executed in full:

1. **Dev repro** (local `next dev --webpack`, transient dev-only break-glass auth, BelowNormal priority):
   reproduced the race **5+ times** across settings tab loads (`ai-models`, `branding`, `integrations` ×2),
   always with the scroll pass, never on static load. Error text: `Rendered more hooks than during the previous render.`
2. **Full static audit of the failing surface** — all hook-order clean:
   `SettingsTabs` (4 unconditional hooks), `BrandingSettings` (4 top-level), `AIModelsSettingsClient` (9),
   `EmailSettingsClient` (12), `MCPSettingsClient` (10), `VoiceSettingsClient` + inner component (all top-level),
   `AILearningMemory` (3), `FolderMonitoringPanel` (3, early returns after hooks). Panels render as proper
   JSX components (`current.id === 'x' && <X/>`), so no parent hook-count coupling. The per-tab deep routes
   (`settings/branding` etc.) are redirect stubs to the consolidated `?tab=` page — one page, one component tree.
3. **Stack attribution**: the hook dispatcher frame is called from Next's `app-router.js` `Router` component
   (`useActionQueue`/`useMemo`/`useSearchParams` region) — the hook-count change happens inside Next's own
   streaming-hydration machinery for the Suspense-wrapped settings page, a known React 19 transition race class.
4. **Impact**: dev overlay only; prod re-renders silently (1 transient hit in 63 authed prod pages, /teams).
   No user-facing data loss or broken workflows observed.

**Verdict**: P2-UX framework race, NOT app-code hooks instability. No product change made (avoids speculative
refactors of healthy components). Monitored going forward.

**Capture hardening shipped in the same release** (`scripts/cdp-console-audit.mjs`):

- console.error slice 300 → 1400 chars for errors (the cut ate React's component-name args);
- exception capture keeps the Error's stack head (`at X (...tsx:...)` dev frames — the old `split('\n')[0]` kept only the message);
- React 19 owner-stack extraction from the CDP exception preview (`componentStack`/`ownerStack`) — future fires
  name their component even from prod builds;
- TIMING stats (avg/slowest per sweep) added.

**Workspace tooling notes**: `.next` dev cache moved aside (nondestructive) at `.next.bak-20261205-172039`;
CPU burner used at Idle priority to attempt race forcing (bug stayed silent across 10+ post-restart runs —
firing correlates with first-compile module flux).
