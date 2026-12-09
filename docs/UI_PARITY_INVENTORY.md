# UI Parity Inventory — living element map

> Per `docs/UI_PARITY.md` rule 5 ("Inventory before interface"): no surface is declared parity
> until its inventory section exists and every row has exactly one status.
> **Our side is measured** (from source as of v0.67.156 — `src/components/dashboard/SidebarNav.tsx`,
> 46 nav labels / 5 groups). **Competitor side is market-pattern level** (the established
> real-estate CRM conventions of Follow Up Boss, kvCORE, Sierra Interactive, Wise Agent,
> LionDesk, Real Geeks, CINC, BoomTown) — rows needing live-competitor confirmation carry
> `VERIFY:` notes. Nothing here is presented as verified against a competitor account.

Status legend (one per element):
- `PARITY` — the competitor-standard slot exists and renders by default.
- `FLAGGED` — capability is unique-to-us or superior; kept built and tested, hidden by default
  behind the UI switch (`src/lib/ui-mode.ts`) per the standing directive.
- `MISSING` — a competitor-standard slot we lack; must be built (never silently absent).
- `NOT-ADOPTED` — deliberately not matched, with the reason recorded.

---

## Wave 1 — Global navigation (sidebar, measured 2026-12-09)

Condensed view of the 7-field taxonomy (meaning/purpose merged; appearance/description are the
sidebar standard: icon + label rows under group headings, left rail, 256px, persistent).

### Core CRM (top of rail — highest-frequency actions first, matching competitor ordering)

| Our item | Competitor slot (pattern) | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Command Center | Dashboard / Home (all 8) | The landing overview: what to do now | Live metrics, queue, shortcuts | `PARITY` slot; our variant is superior → register as FLAGGED variant at parity wave |
| Leads & Contacts | Leads / Contacts (all 8) | The core record list + detail | Search, filter, detail, actions | `PARITY` |
| Tasks | Tasks / Action plans (FUB, kvCORE, Wise) | Follow-up accountability | List, complete, schedule | `PARITY` |
| Deals Pipeline | Deals / Pipeline (FUB, kvCORE, BoomTown) | Transaction progression | Kanban/stages, value tracking | `PARITY` |
| Contracts | Transactions (kvCORE, Sierra) | Contract lifecycle | eSign docs, status | `PARITY` |
| Unified Inbox | Inbox / Conversations (FUB, LionDesk) | One place for all comms | SMS/email/voicemail threads | `PARITY` (ours aggregates more channels → superior variant FLAGGED) |

### Outreach & Marketing

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Marketing Hub | Marketing section (all) | Marketing landing | Overview + entry points | `PARITY` |
| TSF Master Bundle | *(none — courses/LMS)* | Training content | Course delivery | `FLAGGED` (unique-to-us — hidden by default) |
| Trust Funding Course | *(none — LMS)* | Training content | Course delivery | `FLAGGED` (unique-to-us) |
| Drip Campaigns | Campaigns / Drip (FUB, LionDesk, Wise) | Automated nurture | Sequences, triggers | `PARITY` |
| Marketing Studio | *(none — creative suite)* | Asset creation workspace | Templates, export | `FLAGGED` (unique) |
| Publishing Calendar | Social/calendar posting (kvCORE) | Scheduled content | Calendar of posts | `PARITY` |
| Social Connections | Social accounts (kvCORE, LionDesk) | Account linking | OAuth connect, publish | `PARITY` |
| AI Content Gen | AI assistant copy (kvCORE, FUB) | Generate copy | Prompts → copy variants | `PARITY` (ours superior → FLAGGED variant) |
| Media Studio | Media library (Sierra) | Manage media | Upload, organize, reuse | `PARITY` |
| SMS Text Codes | *(none — keyword marketing (LionDesk))* | SMS keyword capture | Code → auto-reply flows | `FLAGGED` (superior; competitor-adjacent exists) |
| Canva Designs | *(none — design integration)* | Canva-created assets | Import/manage designs | `FLAGGED` (unique) |
| Objection Handling | *(none — AI coaching)* | Script/practice coaching | Scenarios, best responses | `FLAGGED` (unique) |

### Properties & Data

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Listings | Listings (all) | Active property inventory | List/map, manage | `PARITY` |
| Lead Map | Lead map view (Real Geeks, Sierra) | Geographic lead view | Map of leads/pins | `PARITY` |
| Foreclosures | *(data feed — BoomTown/CINC have distressed data via partners)* | Distressed-property feed | Search, track, alert | `FLAGGED` (our depth is superior; competitor slot is partner-fed) |
| Data Quality | *(none — data hygiene tools are ops-facing)* | Record hygiene | Dedup, validate | `FLAGGED` (unique) |
| Property Data | Property records (kvCORE, Real Geeks) | AVM/record enrichment | Comps, history, values | `PARITY` |
| Investment Calculators | Calculators (Real Geeks, CINC buyer tools) | Investment math | ROI/mortgage/cashflow | `PARITY` (ours superior → FLAGGED variant) |
| Data Imports | Import tools (Wise, FUB) | Bulk bring-in | CSV/Excel import | `PARITY` |

### Intelligence

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Reporting & Analytics | Reports (all) | Performance insight | Dashboards, exports | `PARITY` |
| Leaderboard | Leaderboards (BoomTown, kvCORE teams) | Team motivation | Rankings, contests | `PARITY` |
| Audit Trail | *(none — compliance/liability log)* | Chain of custody | Who-did-what log | `FLAGGED` (unique — our liability-protection differentiator per IDEAS.md) |

### Automation & AI

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Workflows | Action plans / workflows (FUB, kvCORE) | Guided automation | Multi-step flows | `PARITY` (ours = guided wizards → superior variant FLAGGED) |
| Listing Entry | Listing onboarding (Sierra transactions) | Guided listing setup | Wizard intake | `PARITY` |
| Offer Draft | Offer tools (kvCORE transactions) | Draft offers | Wizard → documents | `PARITY` |
| Agent Studio | *(none — AI agent builder)* | Build AI agents | Config, deploy | `FLAGGED` (unique) |
| AgentCore Console | *(none — agent orchestration)* | Agent ops console | MCP/agent control | `FLAGGED` (unique) |
| AI Avatar Video | Video messages (LionDesk video, kvCORE AI video) | Avatar-led video | Generate, send | `PARITY` (ours superior → FLAGGED variant) |
| Approvals | *(none — governance gates)* | Human-in-loop gates | Review, approve | `FLAGGED` (unique) |
| Segments | Smart Lists (FUB) | Saved dynamic lists | Filter → segments | `PARITY` |

### Platform

| Our item | Competitor slot | Meaning & purpose | Function | Status |
|---|---|---|---|---|
| Agent Websites | Agent sites/IDX (Real Geeks, Sierra) | Public agent sites | Build, publish | `PARITY` |
| Client Portal | Client portal (kvCORE, Sierra, FUB) | Client-facing space | Search, collaborate | `PARITY` |
| Live Portal View | *(none — preview-as-client)* | See what clients see | Impersonated preview | `FLAGGED` (unique) |
| Website Builder | Site builder (kvCORE, Real Geeks) | Edit site content | Sections, themes | `PARITY` |
| Partners | Partner portals (kvCORE teams) | Partner access | Roles, shared records | `PARITY` (enforcement is P2-open — honest disclosure applies) |
| Integrations | Integrations (all) | Third-party connections | Connect, configure | `PARITY` |
| Settings | Settings (all) | Account + workspace config | Tabs, preferences | `PARITY` |
| Sync Queue | *(none — ops/sync monitoring)* | Watch data syncs | Queue health | `FLAGGED` (unique) |
| Document Vault | Document storage (kvCORE, FUB) | File storage | Upload, organize | `PARITY` |
| Help Center | Help/support (all) | Self-serve help | Docs, contact | `PARITY` |

**Wave 1 totals (46 items):** PARITY 29 · FLAGGED 17 · MISSING 0 · NOT-ADOPTED 0.
No competitor-standard nav slot is missing — the gaps run the other way (our unique layer,
correctly hidden by default per the directive).

## Wave 1b — Dashboard shell (CommandCenter) — PENDING

The shell's element set (widgets, ordering, density) requires extraction from
`src/components/dashboard/CommandCenter.tsx` (1,364 lines). This section lands next wave, before
any shell layout parity work (rule 5). `VERIFY:` the competitor dashboard widget ordering
(FUB: action list first; kvCORE: lead alerts first) against live accounts when extracting.

## Wave 2+ — leads (list + detail), pipeline/deals, tasks/calendar, marketing, reporting,
settings/white-label branding, mobile shell. Each lands its inventory before its parity wave.
