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
