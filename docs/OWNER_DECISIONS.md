# Owner Decision Queue — Robert Pelloni

_Compiled 2026-12-01 from the multi-model consensus round (pi/mimo lane + Gemini leg + muse.ai Bobbi coordinator doctrine; ChatGPT leg pending, deltas to be folded in). Nothing here is decided by dev lanes — these are owner gates. Ordered by what unblocks the most downstream work._

## 1. Hank Pilot — Signature (UNBLOCKS EVERYTHING)

The approved 60-day pilot (Nov 16 wording: **$500 setup + $500/mo**, United Beats LLC) is unsigned. Every dev lane is now in feature freeze waiting on this. Post-signature, Hank enters MLS Member ID + Office ID (OUID) + broker RESO token himself at `/dashboard/settings?tab=integrations` (never via email/chat). Outreach is Bobbi's lane.

## 2. Tier-1 Provider Keys (UNBLOCKS REAL MESSAGING + MONETIZATION)

| Key                                                | Unlocks                                                                                                                        |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `STRIPE_SECRET_KEY` + `STRIPE_WEBHOOK_SECRET`      | TSF $997/$1,497 checkout + Universal add-on billing (currently **deliberately disarmed** — `lead_only` mode, verified on prod) |
| RESO MLS token + pilot Member ID                   | Live listings feed instead of local/mock rows                                                                                  |
| `TWILIO_PHONE_NUMBER` (SID/auth already on server) | Real SMS sends + voice                                                                                                         |
| `RESEND_API_KEY`                                   | Real transactional email (currently SIMULATION by design)                                                                      |

## 3. Pricing Ruling Conflict (README/checkout vs your Nov 16 ruling)

Your Nov 16 ruling on record: **$1 trial → $50/seat/mo or $500/seat/yr, founding tier dropped**. The README and (in sibling products) live checkout surfaces still carry older/other models. Please confirm the ruling stands — then lanes sweep all docs/surfaces in one pass. Until then, no lane repeats any pricing claim as final.

## 4. ContentPlanner Login (small, but the sub-app is publicly reachable without a working login)

CP has no functioning prod login. Choose: (a) GitHub OAuth app (`GITHUB_ID`/`GITHUB_SECRET` in CP `.env`), or (b) password system (`User.passwordHash` + register flow). The login page is honest about the gap since v0.67.21.

## 5. Redis :6379 on Hetzner (optional infra)

media-workflow + legacyleads message brokers degrade gracefully without it (payloads dropped, logs throttled v0.67.43). Provision (Docker/redis-server) or accept the degraded brokers for the pilot.

## 6. Smaller calls

- **Lead duplicate guard**: `POST /api/leads` intentionally permissive (webhooks/imports rely on it). Decide: 409 on exact email match, merge, or keep permissive.
- **OpenAI key**: the vault `openai` row is an undecryptable dev fixture; re-save a real key in Settings → AI Models if OpenAI is wanted (DeepSeek currently drives the engine).
- **Hetzner disk at 86%** (11G free): approve pruning policy (fwber growth is the driver; my deploy backups are already pruned to newest-per-app).

---

_Consensus doctrine applied to this repo (all legs agreed): feature freeze until the first signed pilot + first collected dollar; dev lanes do only "first-yes-survivable" work (tenant-zero dry runs, demo kit, docs accuracy); polish is for the second tenant; the named risks are first-real-client data exposure (keep the cross-workspace audit lens) and signed≠funded cash timing._

## 7. Post-freeze product calls (queued from QA, each with options)

- **Public page i18n scope** (from the "partial Spanish" QA finding; dictionary layer is complete 16/16): (a) route page hero/section copy through the `t()` layer — full 16-language marketing pages, or (b) label the switcher honestly ("workspace language" only). Informed note: the switcher currently translates provisioner strings only.
- **IDX `domain` filter** (`/api/idx/search` GET accepts it, never applies it — feed is MLS-wide for every agent website): (a) wire it (per-agent-site listing scopes) or (b) drop the param and document the MLS-wide feed.
- **Partner permission flags** (`canCreateReferral`/`canEditReferral` stored + UI, enforced nowhere — the partner-facing flow doesn't exist): (a) build the partner flow WITH enforcement or (b) drop the flags from the partners UI until then.
- **Public pages chrome** (Bobbi MINOR: landing pages have no header/footer): (a) add site chrome or (b) keep the landing-card style deliberately (note it as design).
- **Lead duplicate guard** (from §6, still open): 409 on exact email match, merge flow, or keep permissive (current pinned behavior).

## 8. Hetzner disk expansion (2026-12-09, v0.67.150) — structural, needs a yes

**Situation (audited, not guessed):** the shared Hetzner volume is at **89% (64G/75G used, 8.1G
free)**. The old advice "prune old backups" is dead — all backup dirs total ~280M. The real
consumers are full build states of 12+ live projects (`/var/www/fwber/repo` alone = 8.0G:
frontend 3.1G + geo 2.2G + git history 2.3G). Safe reclaims are exhausted: /tmp ephemera pruned,
`git gc` ran (only ~20MB — the history is real and GitHub-backed). Built binaries of running
services are off-limits by policy.

**Options:**
1. **Expand the volume 75G → 120G+ (recommended)** — clean, immediate, structural. Hetzner
   resize; ~minutes of downtime or none with online resize.
2. Strip fwber's historical big blobs (`git filter-repo`) + force-push — risky, touches another
   project, needs coordination (history rewrite).
3. Move `fwber-geo`'s 2.2G data to external storage — only if that data is cold datasets.

**Risk if deferred:** the next large deploy or a log burst can fill the disk and take services
down (a full disk breaks PM2 restarts and deploys). Recommendation: do option 1 at your
convenience before the next feature-heavy release.
