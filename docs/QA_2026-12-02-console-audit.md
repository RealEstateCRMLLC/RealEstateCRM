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

| # | Surface | Property | Result |
|---|---|---|---|
| 1 | `/api/leads/[id]/read` | foreign lead → 404 (the fixed IDOR class) | ✅ 404 |
| 2 | `/api/leads/[id]/qualify` | foreign lead → no qualification leak | ✅ clean |
| 3 | `/api/referrals` | foreign partner/lead refs → 404 (the fixed linking class) | ✅ 404 |
| 4 | `/api/esign` PATCH | foreign contract → 404 (ownership-first) | ✅ 404 |
| 5 | `/api/export` | CSV rows carry no foreign identifiers | ✅ scoped |
| 6 | `/api/vault` | anonymous write → 401 | ✅ 401 |

**ISOLATION PROBE: 6/6 HOLD.** Run before every demo and after every deploy that touches a workspace-scoped surface (`node deploy/isolation-probe.mjs`; exits 1 on any breach).
