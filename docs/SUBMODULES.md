# Submodule Structural Map

> Generated 2026-12-08 (v0.67.120), SHA column re-verified 2026-12-09 (v0.67.147) per the
> executive-repo-sync protocol STEP 3.3 (5 of 8 pins had moved since v0.67.120's absorb sweeps —
> exactly the drift this file's header warns about). Re-verify (and
> regenerate the SHA column) after any submodule bump: `git ls-tree HEAD apps/`. This document is
> the at-a-glance answer to "what submodules exist, where do they come from, what is pinned, and
> what do they run as" — do not let it drift (the README/docs numbers discipline applies).

## Inventory (8 submodules under `apps/`)

| Path                       | Remote                                                    | Pinned commit | Role                                                              | Local port (start-all.bat) |
| -------------------------- | --------------------------------------------------------- | ------------- | ----------------------------------------------------------------- | -------------------------- |
| `apps/leadg`               | github.com/RealEstateCRMLLC/leadG.git                     | `01fc969c`    | LeadG lead-gen web (standalone Next)                              | 3001                       |
| `apps/foreclosureworkflow` | github.com/RealEstateCRMLLC/forclosureworkflow.git        | `c4604f09`    | Foreclosure workflow wizard (start-3002.js)                       | 3002                       |
| `apps/contentplanner`      | github.com/RealEstateCRMLLC/socialmediacontentplanner.git | `8671ba1f`    | ContentCommand AI — nested monorepo (`apps/web` + `packages/api`) | 3003 (web), 3031 (api)     |
| `apps/media-workflow`      | github.com/RealEstateCRMLLC/re-agent-workflow-media-1.git | `3e5603cd`    | Media pipeline (buildings, headshots, virtual staging)            | 3004                       |
| `apps/legacyleads`         | github.com/RealEstateCRMLLC/LegacyLeads.git               | `4bc2b8c3`    | LegacyLeads frontend + backend (basePath `/legacyleads`)          | 3005 (web), 3006 (api)     |
| `apps/aicrm`               | github.com/RealEstateCRMLLC/aicrm.git                     | `ab431de7`    | AI CRM (coach, truth-stamped ledger)                              | 3007                       |
| `apps/leadcaller`          | github.com/RealEstateCRMLLC/realestateleadcaller.git      | `35b89b87`    | Lead caller service                                               | 3008                       |
| `apps/prototype`           | github.com/RealEstateCRMLLC/realestateprototype.git       | `75ed7871`    | Prototype API                                                     | 3009                       |

Main app (not a submodule): the Next.js CRM at repo root — local 3000, prod behind
`excellegacyrealtygroup.site` (PM2 `excellegacyrealtygroup`). `scripts/live-audio-server.mjs` runs
on 8090/8091 (WebSocket voice waveform).

## Pinned-commit policy (why SHAs are what they are)

- **`apps/legacyleads` is pinned DETACHED** (`4bc2b8c`) — the tested basePath fix chain. Never
  `git submodule update --remote` this one; advance it deliberately (gitlink SHA must be taken from
  `git rev-parse` and compared staged before commit — `git update-index --cacheinfo` accepts
  fabricated SHAs without validation; see CHANGELOG v0.67.112).
- **`apps/media-workflow` is pinned to a FEATURE-branch commit**
  (`feature/init-media-pipeline-…`) — the media-pipeline work is not merged to its main yet. This
  is deliberate, not drift.
- All other submodules track their `main` at a fixed SHA (save-by-default policy: always commit the
  `apps/contentplanner` gitlink when its worktree moves — MEMORY.md).

## Deploy targets (Hetzner, PM2)

| Service                                | Notes                                                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `excellegacyrealtygroup`               | main CRM — deploy/deploy-all.sh orchestrates version-truth → gates → ship → smokes → isolation probe                   |
| `contentplanner`, `contentplanner-api` | CP web (standalone `server.js`) + CP API                                                                               |
| `leadg`, `angelagent`, `aicrm`, …      | the ~12-service fleet reported by `/api/system/health` (11/12 up; live-audio WS degraded while Redis is unprovisioned) |

## Maintenance loop (keep this file honest)

1. `git fetch --all` in repo + each submodule.
2. `git ls-tree HEAD apps/` → refresh the Pinned commit column.
3. Re-run `node --test tests/subapp-mounts.test.mts` (mount pins) after any gitlink change.
4. Recursive branch sweep: AI-generated branches hide in submodules (2026-12-08: `foundation-build-*`,
   `main-*`, `jules-*` — all redundant at the time of check).

## Consolidation note (v0.67.124)

This file is the ONLY structural map. The former root `SUBMODULE_MAP.md` and `docs/SUBMODULE_MAP.md`
were 2026-11-12 (v0.63.7) snapshots with long-stale SHAs — actively dangerous, since a reader could
trust a wrong pin. Both are now redirect stubs; their SHA tables live on in git history only.

## Provenance (2026-11-12 reconciliation, preserved from the old maps)

- Nested submodules: none (verified recursively across all 8 at the time).
- The 2026-11-12 executive sync reverse-synced 17 submodule feature branches + 6 root feature
  branches to their mains, repointed `legacy/*` → `origin/*`, and cleared conflict-marker residue
  in `apps/aicrm` and `apps/media-workflow`.
- **Branch hygiene warning (found 2026-12-08):** `apps/aicrm` carries LOCAL branches literally named
  `legacy` and `origin` (a botched refspec mirror artifact) plus `*/jules-*` copies. The `legacy`/`origin`
  pair pointed at the same real work line (demo tooling + the middleware basePath login-redirect fix,
  2026-12-04) which is now fully absorbed into aicrm `main` (`ff4ee42e`). Left the stray branch NAMES
  in place (nondestructive) — delete when the owner confirms nothing references them.
