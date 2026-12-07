# TOOLING.md — Verification, Audit & Utility Script Inventory (v0.67.96)

> Section 3 consolidation: what every tracked script does, when to run it, and what it writes.
> The deploy chain itself is documented in `DEPLOY.md`; this file covers the tools around it.

## Deploy-chain gates (run automatically, fail-closed)

| Script | Purpose | Output |
| ------ | ------- | ------ |
| `deploy/deploy-all.sh` | Orchestrator: gates → package → ship → deploy → smokes | stdout + smoke proof packs |
| `deploy/test-gate.sh` | Full live suite vs a throwaway production-mode server (`TEST_GATE_PORT=3105`) | pass/fail, tears down its server |
| `deploy/verify-live-prod.mjs` | Post-deploy probe: unapproved-price guard, billing disarm, mounts | `docs/smoke-results/` |
| `deploy/smoke-auth.mjs` | Cross-app auth surface gate (break-glass creds from `%TEMP%`) | `docs/smoke-results/` |
| `deploy/tenant-zero-dry-run.mjs` | 29-flow pilot walkthrough against PROD — must be 29/29 | `docs/smoke-results/` |
| `deploy/isolation-probe.mjs` | Cross-tenant negative probes — must be 6/6 HOLD | `docs/smoke-results/` |

Proof packs land in `docs/smoke-results/` — **commit them the session they are created**
(untracked files there have been eaten by a sync process three times).

## CDP audit suite (run on demand; needs a live Edge on :9222)

| Script | Purpose | Output |
| ------ | ------- | ------ |
| `scripts/cdp-console-audit.mjs` | Full-site console/network/exception sweep (static + dynamic-route instances) | `scripts/cdp-console-audit.results.json` + stdout coverage table |
| `scripts/cdp-interact-audit.mjs` | Phase-3 exerciser: modals/tabs/search/validation gates (non-destructive) | `scripts/cdp-interact-audit.results.json` |
| `scripts/cdp-shots.mjs` | Screenshot capture of live pages | image files |
| `scripts/link-audit.mjs` | Internal link integrity over the App Router tree | stdout report |

Doctrine (v0.67.92): the audit tools are degradation-first but never false-green — dead evaluators
mark pages UNVERIFIED, corrupt CDP frames flush pending calls instead of hanging, results persist to
JSON for cross-run diffing. A coverage label that fires on every run is a lie (see the GAP→UNENUMERABLE
fix, v0.67.91).

## Functional / data utilities

| Script | Purpose | Notes |
| ------ | ------- | ----- |
| `scripts/cloud-fn-smoke.mjs` | API CRUD smoke with labeled `[QA-AUDIT-TEST]` payloads + cleanup sweep | owns the write-side safety gate |
| `deploy/seed-demo.mjs` | Seed a realistic demo lead cohort (`DEMO_KIT.md`) | `--apply` only with an owner-chosen demo workspace |
| `scripts/load-default-campaigns.mjs` | Load the smart-mailer default campaign set | idempotent |
| `scripts/live-audio-server.mjs` | WebSocket live-audio stream server (leadcaller) | runs as its own service |

## Conventions

- All tools are **read-only against PROD** except `cloud-fn-smoke.mjs` (labeled writes + cleanup) and
  `seed-demo.mjs` (explicit `--apply`).
- Break-glass admin creds: `%TEMP%/prod-admin-email.txt` / `prod-admin-pw.txt`, read at runtime, never
  printed. Tools skip cred-gated checks gracefully when absent.
- Heavyweight runs (builds, sweeps) execute at below-normal priority so the workstation stays responsive.
