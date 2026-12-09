# Competitive Parity Catalog

> Grounded in the real `src/lib/featureParity.ts` `FEATURE_REGISTRY` (the live
> `FeatureModeToggle` in the dashboard sidebar reads exactly this). **Competitor
> columns are intentionally blank** — this catalog will not invent what a competitor
> ships. Fill those columns from real product evidence (their site, a trial, a sales
> call) and the competitive story becomes data-backed.
>
> This is the "identify each element of each competing product" work: the framework +
> our own mapping is real and complete; the competitor cells are the homework.

## The Model (owner directive)

> "The customer should say: this product does what [the competitor's] product does,
> and also has all of this extra stuff. We're going to be able to do competitor
> parity... flip a switch and show we do much more."

Two tiers, one switch (the **FeatureModeToggle** in the sidebar):

- **Standard (default)** — the competitor-matched real-estate-CRM surface. Shown **by
  default**, so a demo reads as "this does what yours does" with zero friction.
- **Advanced ("much more")** — our beyond-competition capabilities. **Hidden by
  default**, revealed when the operator flips the switch: "…and here's the rest."

`UI_FEATURE_MODE=parity` (internal default) or `=enhanced` sets the starting state; the
live toggle (Standard ↔ Advanced) flips it in-session with no rebuild.

## Tier 1 — Standard (Competitor-Matched) — shown by default

These are the expected CRM primitives. A competitor has equivalents; we match them.

| Feature (our label) | Route | Us | Competitor A | Competitor B | Competitor C |
|---|---|---|---|---|---|
| Command Center | `/dashboard` | ✅ | | | |
| Leads & Contacts | `/dashboard/leads` | ✅ | | | |
| Tasks | `/dashboard/tasks` | ✅ | | | |
| Deals Pipeline | `/dashboard/deals` | ✅ | | | |
| Contracts | `/dashboard/contracts` | ✅ | | | |
| Unified Inbox | `/dashboard/inbox` | ✅ | | | |
| Drip Campaigns | `/dashboard/campaigns` | ✅ | | | |
| Listings | `/dashboard/listings` | ✅ | | | |
| Lead Map | `/dashboard/map` | ✅ | | | |
| Reporting & Analytics | `/dashboard/reporting` | ✅ | | | |
| Social Connections | `/dashboard/social` | ✅ | | | |
| Data Imports | `/dashboard/imports` | ✅ | | | |
| Audit Trail | `/dashboard/audit` | ✅ | | | |
| Data Quality | `/dashboard/data-quality` | ✅ | | | |

## Tier 2 — Advanced ("And we do much more") — behind the switch

The differentiators. Most real-estate CRMs do **not** ship these; this is the "walk
away saying 'and also all of this extra stuff'" set.

| Feature (our label) | Route | Us | Competitor A | Competitor B | Competitor C |
|---|---|---|---|---|---|
| TSF Master Bundle | `/trust-services` | ✅ | | | |
| Trust Funding Course | `/trust-course` | ✅ | | | |
| Marketing Studio | `/dashboard/marketing-studio` | ✅ | | | |
| AI Content Generation | `/dashboard/agent-websites?tab=ai-creator` | ✅ | | | |
| Media Studio | `/dashboard/workflows?tab=marketing-media` | ✅ | | | |
| SMS Text Codes | `/dashboard/marketing?tab=text-codes` | ✅ | | | |
| Canva Designs | `/dashboard/canva` | ✅ | | | |
| Objection Handling | `/dashboard/objections` | ✅ | | | |
| Foreclosures (intake) | `/dashboard/workflows?tab=foreclosure-intake` | ✅ | | | |
| Property Data | `/dashboard/property-data` | ✅ | | | |
| Investment Calculators | `/dashboard/calculators` | ✅ | | | |
| Leaderboard | `/dashboard/leaderboard` | ✅ | | | |
| Workflows | `/dashboard/workflows` | ✅ | | | |
| Agent Studio | `/dashboard/agent-studio` | ✅ | | | |
| AI Memory | `/dashboard/settings/ai-memory` | ✅ | | | |
| AI Models | `/dashboard/settings/ai-models` | ✅ | | | |
| MCP (agent control plane) | `/dashboard/settings/mcp` | ✅ | | | |

> Every route above is a real route in the app (verified by the sitemap registry +
> `FEATURE_REGISTRY`); the ✅ marks our capability. The competitor columns stay empty
> until filled with real evidence — that is deliberate honesty, not an omission.

## The Demo Script (flipping the switch)

1. Land the customer on `/dashboard` in **Standard** mode: they see a complete,
   familiar CRM (Tier 1) — "this does what [competitor] does."
2. Flip the **FeatureModeToggle** in the sidebar to **Advanced**. The nav instantly
   reveals Tier 2 — the seventeen beyond-competition capabilities (each badged
   `✦ advanced`). "…and this is the rest."
3. The switch is a real UI control (`FeatureModeToggle`), so the reveal is live and
   tangible — not a slide, not a screenshot.

## Open work (needs owner input)

- **Fill the competitor columns.** Name the 2–3 products we're positioning against
  (e.g. Follow Up Boss, kvCORE, Sierra Interactive) and I'll map each competitor's
  real feature set into the columns from public evidence.
- **Validate the tier split.** The baseline/enhanced line is currently the registry's
  default classification. If a feature should flip tiers for competitive reasons
  (e.g. a competitor has something we classified "enhanced"), say so and I'll move it.
