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
