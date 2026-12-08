# ROADMAP.md — Structural Milestones (2026-12-02)

*Major, long-term direction. Granular work: `TODO.md`. Owner gates: `docs/OWNER_DECISIONS.md`. Historical roadmap detail: `docs/ROADMAP.md`.*

## Now — Pilot Activation (feature freeze)

Everything serves one milestone: **a signed, onboarded, paying pilot whose agents work in the product daily.**

- [x] Product completeness (69 pages / 90 API routes / 17 sector packs / 16 languages / trust funnels) — counts measured via `git ls-files src/app/**/page.tsx` + `src/app/api/**/route.ts` (2026-12-08 truth sweep)
- [x] API auth-surface hardening + IDOR sweeps (v0.67.1–47); tenant-zero dry run 29/29 green
- [x] Demo kit + QA tooling (console audit 63/63, seed script, deploy orchestrator rebuilt)
- [ ] **Signed pilot → first collected dollar** (owner chain: signature, Tier-1 keys, pricing ruling)
- [ ] Authenticated QA sweep complete (blocked on vault login)

## Next — Pilot Delivery Reliability

- [ ] Tenant-isolation proof pack beyond source scans: two provisioned tenants, negative tests, snapshot restore, audit export (the existential item before a real client's data lands)
- [ ] Onboarding automation: workspace provisioning runbook → scripted (14-day promise needs a 14-minute path)
- [ ] Real messaging live (Twilio/Resend keys) + billing armed on owner ruling
- [ ] MLS live feed (RESO keys) replacing mock/listing rows

## Later — Scale the Universal Story

- [ ] Self-serve white-label provisioning (sector/brand/language in three taps → paid)
- [ ] Multi-region data plane (Postgres + replicas; SQLite is the current ceiling)
- [ ] Tool marketplace on the MCP surface (metered add-ons per workspace)
- [ ] Voice-native workflows (leadcaller → full dashboard control)

## Explicitly not doing (until further notice)

New features, new sectors, new languages, new sub-apps, redesigns, rewrites, billing arm-up, and anything that can't name the pilot it serves. (Consensus cut list, 2026-12-01.)
