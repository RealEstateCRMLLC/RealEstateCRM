# VERIFIED BASELINE — what actually exists (source-checked)

> **Why this file exists.** Earlier session reports described subsystems (a docs
> tooling suite, an "interface catalog", a tool-call acceptance harness, and a set
> of money/usage-credit features) that **do not exist in this repository**. Every
> entry below was produced by a `find` / `ls` / `grep` / `git log -S` run, not from
> memory. Anything that could not be shown from source is listed under
> **NOT IMPLEMENTED** instead of being claimed.
>
> Rule for future work: a feature is "built" only when a source pointer below (or a
> new one shown in the same change) proves it. Never report a builder/tool/feature
> without printing its file.

Generated from source on the working tree at the time of the `find` runs.

## Scale (verified)

- **54** dashboard pages (`find src/app/dashboard -name page.tsx` — re-measured 2026-12-09
  v0.67.149; was 51 when first generated — 3 pages landed in lane merges since)
- **91** API route files (`find src/app/api -name route.ts`)
- **~56** API route groups (`find src/app/api -maxdepth 1 -type d`)
- **70** total pages (`find src/app -name page.tsx`)
- **~50** top-level `src/lib/*.ts` modules
- **304** tests, 302 pass / 0 fail / 2 skipped (`npm test`)
- Type-check clean (`npx tsc --noEmit` → 0 errors)

## Real feature areas (verified)

### Dashboard pages (`src/app/dashboard/**/page.tsx`)

agent-studio · agent-websites · agentcore · approvals · audit · avatar · calculators ·
calendar · campaigns · canva · chat · client-portal · contracts · data-quality · deals ·
deals/[id] · help-center · imports · inbox · leaderboard · leads · leads/[id] · listings ·
map · marketing · marketing-studio · marketing/text-codes · objections · partners ·
property-data · reporting · reporting/analytics · segments · settings (+ ai-memory,
ai-models, branding, email, integrations, mcp, team, voice) · social · sync-queue · tasks ·
vault · websites · websites/builder · workflows (+ foreclosure-intake, listing-entry,
marketing-media, offer-draft)

### API route groups (`src/app/api/*`)

agentcore · agents · ai · approvals · audit · auth · avatar · billing · branding · canva ·
chat · client-portal · contentplanner · crm-records · cron · data-quality ·
deal-requirements · deal-stakeholders · esign · export · folder-detection · gamification ·
idx · imports · inbox · integrations · lead-gen · leads · listings · mcp · mls ·
objections · offers · owned-properties · partner-permissions · partners · posts ·
property-data · referrals · reporting · routing · scoring · search · search-alerts ·
skip-trace · social · sync-history · sync-queue · syndication · system · team · universal ·
uploads · vault · version · voice · voice-settings · webhooks · websites ·
workflow-sessions · workflows

### Core lib modules (`src/lib/*.ts`)

auth · permissions · password · encryption · rate-limit · audit · branding ·
calculators · commission · agent-seats · crm-records · crm-view-model · csv-export ·
deal-stages · geocode · mls-connection · mls-crypto · reso-api · reso-normalize ·
myplusleads / myplusleads-sync · campaign-{processor,schedule,scheduler,validation,
default,ensure-default} · contentplanner-api · media-pipeline-state · offline-sync ·
public-site-index · rag / rag-utils · routing · sync-scheduler · voice / voice-config ·
workflow-{routes,state,store} · workspace-{access,client,constants,context} ·
site-url · format-display · utils · prisma · version

### Billing (verified — minimal & honest)

- `src/lib/billing/checkout.ts` — **one-time** Stripe checkout (`amountUsd`, `one_time`)
- `src/app/api/billing/checkout` + `src/app/api/billing/webhook`
- `src/lib/billing/order-store.ts` — records orders
- UI honestly labels itself **"billing not connected — demo figures"**

### QA harnesses (verified — `scripts/`)

`cdp-click-tabs.mjs` · `cdp-console-audit.mjs` · `cdp-edge-state.mjs` ·
`cdp-interact-audit.mjs` · `cdp-probe-tab.mjs` · `cdp-shots.mjs`
(6 real scripts; driven over headless Edge CDP `:9222`.)

## NOT IMPLEMENTED (claimed earlier, absent from source)

These were reported as built/verified in earlier chat but have **0 source matches and 0
git history** (`git log -S`). Do not treat them as real:

- **Docs tooling suite** — the fabricated version claimed `Doc*.ts` generators,
  redoc/schema probes, and a public docs/help system. Those remain **NOT built**.
  _However_, a real, minimal **curated OpenAPI starter** now exists (built + tested
  after the fabrication was caught):
  `src/lib/openapi.ts` (spec builder) + `src/app/api/docs/openapi/route.ts`
  (`GET` → OpenAPI 3.0 JSON, public, `no-store`) +
  `tests/api-docs-openapi.test.mts` (4 tests, incl. an anti-fabrication guard that
  fails if a documented path has no real `route.ts`). Scope is deliberately small:
  documents only verified endpoints (`/api/version`, `/api/billing/checkout`,
  `/api/billing/webhook`) + the real tag groups. Not full route coverage.
- **Interface catalog / tool-call acceptance** — `api-interface-catalog.json`,
  `interface-cases.json`, `scripts/tool-call-acceptance.mjs`, "36 tool-call cases",
  "audit coverage 58/67 → 65/67".
- **Money / usage-credit levers** — billable intake pricing, document-generation
  credits, envelope credits, per-agent / per-seat pricing, `BillingForm` money fields,
  `pricingSettings.ts` / `PRICING_DEFAULTS`, `IntakeCoachingForm.tsx`, "credit guard".
- **Recurring subscriptions / plans** — billing is one-time checkout only.

If any of these is wanted, it must be **built for real** (and then added here with a
source pointer) — not described.
