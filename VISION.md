# VISION.md — RealEstateCRM (Excel Legacy Realty Group)

_The single source of why this product exists. Read this before building anything._

## The promise in one line

**Nothing goes cold.** Every lead, every follow-up, every contract on one screen — and the system nags _you_ before things fall through.

That is the entire product to the buyer. Everything else (17 sector packs, 16 languages, trust funnels, AI) is capability behind that promise, not the pitch. Demos follow `docs/DEMO_KIT.md`: one hook, one path, no tours.

## The buyer's problem (why leads die)

Leads arrive from five places (Zillow/Realtor.com feeds, walk-ins, signs, referrals, past clients) and
fall through three cracks: **nobody owns the follow-up** (the lead sits in someone's inbox), **the
handoff loses context** (the showing happened, the notes didn't), and **the paperwork trail goes
cold** (the contract stage nobody watched). Each crack is a specific, nameable failure the dashboard
makes visible the morning it happens — "what's hot, what's late, what's on me today" is not a feature
list, it is the three cracks closed. Every roadmap item is judged against this: if it does not close a
crack or widen the promise, it waits.

## Who it serves

- **Primary:** small brokerages and teams (10–100 people) whose leads arrive from five places and die in three. The pilot model: $500 setup + $500/mo, white-glove onboarding ("live in days, not quarters").
- **Secondary:** the Personal Property Trust funnel (TSF) — a licensed, attorney-reviewed document/course/assembly business attached to the same command center.
- **Tertiary (built, deliberately unpushed):** Universal CRM — the same engine re-skinned for any vertical (17 sector packs) and any language (16, RTL included). It is the scale story, not the current sale.

## Core concepts

1. **The workspace is the tenant.** Every record belongs to exactly one workspace; every query binds the caller's workspace through one chokepoint (`requireWorkspaceAccess`). Data isolation is step zero — the first real client's data must never be one bug away from another tenant. This invariant is pinned by tests (`tenancy-guard`, `realestatecrm-security`).
2. **Honest by default.** No fake data pretending to be real; simulation modes say they are simulating; billing stays disarmed until the owner arms it; docs never carry claims the product can't prove. (We have been burned three times by fleet fact-drift — Mercury/$5k/Hank, "8 sectors" — and each time the fix was truth discipline, not code.)
3. **The daily driver is the dashboard.** 52 pages of depth exist, but the morning view leads: what's hot, what's late, what's on me today. Workflows are consolidated; new surfaces must justify their sidebar entry or live behind an existing one.
4. **Sub-apps are satellites.** leadg, foreclosure, leadcaller, aicrm, contentplanner, media-workflow, legacyleads each solve one job and share auth/tenancy conventions. They are deliberately not fused into the main app — independent deploy units, shared spine.
5. **Every deploy proves itself.** The release chain is part of the product, not scaffolding:
   version-truth → typecheck → lint → build → tree-stability → the full live test suite against a
   throwaway production-mode server (306 tests) → package → ship → smokes → the 6/6 tenant-isolation
   probe. A release cannot reach customers without passing every layer, and the gates are fail-closed
   by design (torn builds refuse to ship; stale gate servers are refused; test creds are pinned
   deterministically). This is what makes the honesty doctrine mechanical instead of aspirational —
   see DEPLOY.md for the chain in detail.
6. **Counts are measurements, not prose.** Every number in every doc (69 pages, 90 API routes, test
   counts, sector counts) is grepped against live data before it is committed. We have been burned by
   doc drift more than by code bugs; the ratchet and truth-sweep tests exist so the docs cannot lie.

## User-satisfaction design

- **Time-to-first-value < 10 minutes:** import leads → dashboard shows them → first task created. The tenant-zero dry run (`deploy/tenant-zero-dry-run.mjs`, 29 flows) is the executable definition of this path and must stay green on every deploy.
- **Never lose work:** every destructive action is scoped and reversible in the UI; exports are one click (CSV with column whitelists).
- **Guidance where it's non-obvious:** tooltips on jargon (INFO badges), a help center in-app, and a user manual that mirrors every change.
- **The client-facing surface (portal) is the product's second impression:** clean, white-label, nothing internal leaks into it.

## What success looks like

- A signed pilot whose agents work in it daily without prompting. ("Signed ≠ funded" — success is the first collected dollar, then renewal.)
- A demo that survives contact with a cold stranger: one hook, five minutes, no architecture tour.
- A repo where every claim in every doc is checkable, every test is tracked, and the console is clean (69/69 pages, audited per release — page count measured via `git ls-files`, 2026-12-08 truth sweep).
