# ROADMAP.md — Structural Milestones (2026-12-02)

_Major, long-term direction. Granular work: `TODO.md`. Owner gates: `docs/OWNER_DECISIONS.md`. Historical roadmap detail: `docs/ROADMAP.md`._

## Now — Pilot Activation (feature freeze)

Everything serves one milestone: **a signed, onboarded, paying pilot whose agents work in the product daily.**

- [x] Product completeness (70 pages / 91 API routes / 17 sector packs / 16 languages / trust
      funnels) — counts re-measured 2026-12-09 (v0.67.149) with BOTH methods: `find src/app -name
page.tsx` = 70, `git ls-files 'src/app/**/page.tsx'` = 69 (the glob undercounts — it misses
      zero-depth `src/app/page.tsx`; find is authoritative). API routes 91 (both methods agree;
      +1 vs the 2026-12-08 sweep = `api/version` v0.67.143). Method note kept because the 69/70
      discrepancy is pure counting-tool semantics, not drift.
- [x] API auth-surface hardening + IDOR sweeps (v0.67.1–47); tenant-zero dry run 29/29 green
- [x] Demo kit + QA tooling (seed script, deploy orchestrator rebuilt)
- [x] **E2E test harness** — CDP against deployed prod: `scripts/cdp-console-audit.mjs` (full authed route
      sweep), `cdp-probe-tab.mjs` (A/B repro), `cdp-interact-audit.mjs`; cookie-jar auth via break-glass creds
- [x] **Authenticated QA sweep complete** (was "blocked on vault login" — break-glass creds unlocked it):
      **76/76 authed pages clean, 0 console errors / 0 uncaught exceptions** after the React #310 fix (v0.67.138)
- [ ] **Signed pilot → first collected dollar** (owner chain: signature, Tier-1 keys, pricing ruling)
- [ ] Interactive-tool + money-path E2E (read-only UI interactions tested; CRUD/billing deliberately unexercised)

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
