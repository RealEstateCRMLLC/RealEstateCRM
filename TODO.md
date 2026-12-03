# TODO.md — Granular, Immediate (2026-12-02)

*Short-term tasks. Structural milestones: `docs/ROADMAP.md`. Owner decisions: `docs/OWNER_DECISIONS.md`. Consensus doctrine: `docs/CONSENSUS_2026-12-01.md` (feature freeze — only first-yes-survivable work).*

## P0 — before the next demo / pilot touchpoint

- [ ] **Authenticated QA sweep** (52 dashboard pages + functional smokes) — parked on the correct admin password landing in the muse.ai vault secure card (saved entry was rejected). Then cross-check Bobbi's findings and fix.
- [ ] Keep `tenant-zero-dry-run.mjs` at 29/29 on every deploy (run before any demo — it IS the pre-demo checklist).
- [ ] Demo seed decision: run `deploy/seed-demo.mjs --apply` when a demo workspace/context is chosen (labeled `DEMO_KIT_SEED`, never the pilot's live rows).

## P1 — QA backlog (from dual-track audit 2026-12-02)

- [ ] Partial Spanish localization on public pages (Bobbi MINOR) — inventory the missing strings, decide full translation vs English fallback copy.
- [ ] Public pages carry no header/footer (Bobbi MINOR) — design decision needed: add site chrome or keep the landing-card style deliberately.
- [ ] `/universal` add-on state fix shipped (v0.67.46) — verify in the authenticated sweep once unblocked.

## P1 — test rebuilds (lost untracked suite; full inventory in HANDOFF)

- [x] `tenancy-guard` · [x] `realestatecrm-security` · [x] `compliance-packs` · [x] `emds`
- [ ] Next up: `workflow-builder` (15), `smart-mailer` (9), `call-transcription` (12), `identity-vaulting` (6) — each committed at creation.
- [ ] `disclosures` — RE-SCOPE first (surface moved to sub-apps); don't rebuild against the dead surface.

## P2 — hygiene

- [ ] Disk: Hetzner at ~84% — owner pruning policy for `~/.old-excellegacyrealtygroup-20261128` + `~/realestatecrm-backup`.
- [ ] `.gitmodules` historical duplicates: warnings during rebase come from old commits' file; live file is clean. Cosmetic — never rewrite history for it.
- [ ] main-vs-aicrm MCP surface reconciliation (drift noted in MEMORY.md).
- [ ] PartnerPermission.canCreateReferral/canEditReferral are decorative (stored + UI, enforced nowhere) — the partner-facing referral flow that honors them does not exist yet. Build the flow WITH enforcement or drop the flags from the UI.
- [ ] IDX GET `domain` filter is half-wired (param accepted, never applied — feed is MLS-wide for every agent site): product decision, then wire or drop (idx/search/route.ts).
- [ ] README/docs numbers discipline: every count in prose (pages, packs, tests) greps against data before commit (the 8→17 lesson).

## Standing hygiene

- [ ] Commit every test/doc the session it's created (the loss incident's prevention rule).
- [ ] `CHANGELOG.md` newest-first with the `VERSION.md` string; every deploy records what shipped.
- [ ] Rebase on origin before pushing (a concurrent sync process shares this checkout).
- [ ] Console audit stays 63/63 (or the new count) before demos.
