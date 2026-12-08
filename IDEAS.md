# IDEAS.md — Aggressive Ideas (unfunded, undated, unconstrained)

*Deliberately unranked and unapproved. Nothing here is roadmap. It exists so ambition has a home and the roadmap stays boring. Owner decides what escapes.*

## Product pivots & expansions

1. **"Nothing Goes Cold" as a standalone product.** Rip the follow-up engine out of the CRM into a $29/mo widget that sits on top of ANY CRM (follow-up nagging + lead capture). The hook is the product. Upsell the full CRM later.
2. **Voice-native CRM.** The leadcaller sub-app is the seed: drive the ENTIRE dashboard by voice ("mark the Whitfield lead hot, schedule Thursday"). Agents work from cars; keyboards lose deals.
3. **The trust-funnel flywheel.** TSF buyers are landlord/investor leads. Turn every trust sale into CRM lead-gen automatically — document funnel as the top of the CRM funnel, priced to print leads.
4. **Franchise/white-label marketplace.** Universal CRM already provisions sectors + brands + languages in three taps. Make it self-serve: a broker signs up, picks a pack, gets "their" CRM in 14 minutes instead of 14 days. Charge setup anyway.
5. **MLS aggregation play.** Once RESO keys are live across enough brokerages, the normalized listing layer becomes a product of its own (comps, market reports, days-on-market analytics — the `market-oracle` lib is already sketched).
6. **Compliance-as-a-service.** The 17 packs carry per-sector compliance guidance. Flip it: continuous compliance scanning of a brokerage's paperwork against the pack rules, with an audit export. Regulated industries pay for anxiety removal.

## Architecture / re-engineering

1. **Local-first sync engine.** Offline-sync lib exists; go further — CRDT-based records so field agents at showings edit offline and merge conflict-free. SQLite everywhere, sync when connected.
2. **Go/Rust gateway.** Move the hot API paths (auth, leads CRUD, exports) to a small Go service in front of Next.js. Next.js stays for SSR/UI. Latency + memory both improve; the VM footprint shrinks.
3. **Event-sourced timeline.** Every mutation already writes timeline events — commit to it fully: an append-only event log with derived projections. Time-travel debugging, instant audit, undo for everything.
4. **Agent tool marketplace.** The MCP surface (11 tools) becomes pluggable: brokerages subscribe tools (skip-trace, staging photos, e-sign) per-workspace with metered billing. Platform economics on top of seats.
5. **Hetzner → multi-region.** Single-region SQLite is the ceiling. Postgres + read replicas + object storage for media-workflow, then EU region for international tenants (16 languages already ship).
6. **Port the UI islands.** The 52 dashboard pages are React server components with islands — progressively replace the heaviest interactive islands (kanban, calendar, map) with precompiled Solid/Qwik components for speed.

## Operational / GTM

1. **The dry run as a sales artifact.** `tenant-zero-dry-run.mjs` output (29/29, timings) printed as a one-page "proof of life" leave-behind after every demo. Evidence beats adjectives.
2. **Concierge migration service.** "We import your chaos" — spreadsheets, MLS exports, old CRM CSVs, done-for-you at setup. The `imports` page exists; make the humans part of the product.
3. **Public status + trust page.** Uptime, security posture, data-handling promises on a public page. Brokerages hand over their client list — show them the care. (SECURITY.md content, productized.)
4. **Weekly "deal desk" digest email.** The smart-mailer engine drafts a Monday morning brief per agent: stale leads, hot deals, missing paperwork. Habit-forming; retention-shaped.


## [2026-12-02] Fresh tranche (from the v0.67.84–93 honesty/tooling campaign)

1. **"Proof-of-honesty" as the sales wedge.** The whole campaign's doctrine (no false greens, honest UI,
   labeled unenforced features, deterministic gates) is itself the pitch: ship a public "how we verify"
   page — live test counts, the deploy chain, the isolation probe results — as the trust artifact that
   beats every competitor's feature list. Real-estate brokerages buy liability protection.
2. **QA-fleet-as-a-product.** The CDP audit suite (console sweep + interact exerciser + persisted results +
   cross-run diffing) is a shippable QA bot for any SaaS demo: "we watch your demo the way a buyer's
   skeptic would." The dual-agent Muse.ai pattern makes it multi-model by design.
3. **Deterministic-demo mode.** A `DEMO_KIT_SEED` + recorded-mutation layer so every demo replays the SAME
   29-flow walkthrough with realistic timing (the tenant-zero dry run already IS the script) — demo
   reliability becomes a build artifact, not a performance.
4. **The memory fleet as a sellable "crew."** HyperNexus L2 memory + cross-harness sessions already give
   the lanes shared long-term memory. Package the pattern: small brokerages get a "team of agents" that
   remember every client interaction across channels — the actual product behind the voice/CRM ideas above.

## [2026-12-08] Third tranche (from the E2E/#310 campaign + multi-lane ship work)

1. **"Provably-correct deploy" as the wedge.** The whole chain — MD5-verified tarball → swap-safe
   zero-downtime swap → automated post-deploy E2E proof ("76/76 authed pages clean, 0 exceptions") — is a
   *shippable trust artifact*. Every release carries its own E2E certificate. Brokerages hand over their
   client list; show them the chain of custody. Beats any competitor's "99.9% uptime" sticker.
2. **Differential-fix verification, generalized.** The A/B probe that pinned React #310 (crash-on-redirect
   vs clean-direct) is a *pattern*: every bug fix ships with a before/after differential probe that proves
   the defect existed and is gone. Regression-proof QA as a build step. Productize as a PR bot.
3. **The false-success detector as a service.** This whole campaign was a hunt for fake-success UI (buttons
   that lie about sending, phantom bulk actions, undisclosed simulation). Turn the doctrine into a scanner:
   point it at any SaaS dashboard, it flags every surface that claims work it didn't do. "We find the lies
   in your dashboard" — sell to compliance-heavy buyers.
4. **Multi-lane autonomous ship safety.** The merge-guardrails + pre-bump version-lock + co-operative-lane
   discipline that let two AI agents ship to one repo without trampling each other is itself the hard
   problem in agentic engineering. Document + package the *process* (not just the code) as a playbook.
5. **Cold-lead resurrection with reasons.** "Nothing Goes Cold" nags; this *reasons* — read the lead's
   timeline, infer why it stalled (price, timing, financing, went with a competitor), and draft the
   specific re-engagement play. The event-sourced timeline (architecture idea #3) is the substrate.
6. **Field-agent capture (voice + camera).** At a showing, the agent narrates; the phone captures photos +
   notes + follow-ups hands-free. media-workflow + leadcaller are the seeds. Agents work from cars and
   doorsteps — the keyboard is the enemy.
7. **Anti-lock-in data-portability play.** "Your book of business leaves with you, one click" — a public,
   enforceable export promise. Brokerages have been burned by CRM lock-in; make the exit easy and they'll
   choose you. Counterintuitive retention.
8. **License + CE compliance tracker.** Track agent licenses, continuing-education requirements, and
   expirations per sector (the 17 packs already carry the domain rules). Anxiety-removal for broker-owners
   who personally vouch for every agent's paperwork.
9. **Hyperlocal farm-area market reports.** The `market-oracle` lib auto-generates neighborhood market
   briefs (DOM trends, comps, inventory) agents can send to their farm — a lead-gen engine disguised as
   market intelligence. MLS feed is the input.
10. **Book-of-business graph visualizer.** Render leads → deals → referrals → trusts as a living network
    graph; surface the referral clusters and the at-risk nodes. Makes the flywheel (product idea #3)
    *visible* to the agent, not just true in the database.
11. **Architecture: E2E harness shift-left.** Run the CDP audit against every PR *preview*, not just prod.
    The React #310 class (15 pages silently broken in prod) would've been caught pre-merge. Preview-deploy
    + audit = the gate.
12. **Architecture: SQLite → Litestream → Postgres.** Cheap HA now (stream SQLite to object storage, cheap
    point-in-time recovery) before the full Postgres/multi-region lift — buys reliability without the
    migration risk while the pilot lands.
