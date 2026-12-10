# PARITY-FIRST — competitor-identical UI doctrine

> Owner directive (Robert, 2026-12-09). This document is the working spec.
> Doctrine also stored in fleet memory (`decision:parity-first-doctrine`).

## The doctrine in one paragraph

Every customer-facing surface — web interface, web client, future mobile app
(wrapper or native), and every whitelabeled branded page — must be **visually
identical in layout and function** to comparable competing products. We map
each competitor element (meaning, purpose, appearance, description, function)
and reach equivalent ability and appearance. **We never delete our progress:**
anything that is superior to or unique versus the competition is **hidden by
default** behind a switch. Default mode proves *"we do everything they do"*;
one flipped switch proves *"and much better too."* The parity work is itself
the design gym: implementing the same elements in multiple ways (and trying
variations) teaches the most intuitive layout, and we converge on ordering
that is sensible, rational, and prioritizes the most important / most-used
elements.

## Target competitor set (all seven, per Robert 2026-12-09)

| # | Product | Design language we absorb |
|---|---------|--------------------------|
| 1 | **Follow Up Boss** | the usability benchmark — fast, dense, agent-beloved |
| 2 | **kvCORE** | the all-in-one platform benchmark — deep, configurable |
| 3 | **GoHighLevel** | agency all-in-one — funnels/campaigns/reputation |
| 4 | **HubSpot** | polished SaaS — onboarding, tooltips, empty states |
| 5 | **BoomTown** | classic RE lead-conversion pipeline |
| 6 | **Wise Agent** | simple classic CRM |
| 7 | **LionDesk** | transaction + video-communication CRM |

Scope: **responsive web first** (mobile app later phase, same doctrine).

## Mode architecture

### Dual implementations — reconciliation (2026-12-09)

The doctrine shipped twice in parallel lanes: `src/lib/featureParity.ts`
(registry + nav integration + `UI_FEATURE_MODE`) and `src/lib/ui-mode.ts`
(resolver primitives + `UI_MODE`/`UI_FEATURES`). Both are kept (the directive's
overlap rule), with one source of truth for behavior:

- **Canonical switch: `UI_FEATURE_MODE=enhanced`** (featureParity owns the
  registry and the nav filtering).
- **Alias: `UI_MODE=innovation`** — honored when the canonical name is unset
  (bridged in `resolveUiFeatureMode`). An explicit canonical value always wins,
  including an explicit `parity` denying an innovation alias.
- Before the bridge, flipping `UI_MODE=innovation` silently revealed NOTHING.
  Pinned by tests (`feature-parity.test.mts` bridge pin).
- Future consolidation (one module delegating to the other) is a TODO when one
  lane owns both files; until then this bridge keeps config coherent.


```
uiMode: "parity" (DEFAULT) | "innovation"     // src/lib/ui-mode.ts (code wins)
```

Implementation lives in `src/lib/ui-mode.ts` + charter `docs/UI_PARITY.md`
(built in parallel lane, v0.67.155 — this spec and that charter are
companion docs: charter = mechanism, this file = competitor mapping).

- **parity** — competitor-identical surfaces. Every element maps 1:1 to the
  competitor set's common denominator. Unique/superior capabilities render
  hidden (`data-ui-tier="innovation"` sections unmounted).
- **innovation** — everything visible: our full agentic layer and beyond.
  Per-feature overrides (`UI_FEATURES`) reveal single capabilities at a time.
  Fail-closed: unknown config renders parity.

Switch placement: workspace settings (owner-only), whitelabel-configurable.
Nothing is removed from the codebase — hiding is presentation-tier only.

### Our known super-tier (hidden by default, kept + developed)

| Capability | Why it beats the set |
|---|---|
| Agentic hierarchy (agent-studio, agentcore, agent-websites) | no competitor has workspace-scoped agents |
| Agentic memory (ai-memory settings) | cross-session business memory |
| Bulk smart-plan enroll + bulk actions | one-click campaign ops |
| Hierarchy validator + onboarding phases | structured org bootstrap |
| MCP surface / tools | programmable integrations |

## Pre-rollout baseline (live tenant, 2026-12-09, dedicated-tab CDP)

The deployed tenant currently shows the FULL nav (46 items) including all
enhanced-tier surfaces — the deployed build predates the parity filtering, so
this is the "before" state of the rollout. Observations:
- Enhanced surfaces visible pre-rollout: `/dashboard/agent-studio`,
  `/dashboard/agentcore`, `/dashboard/agent-websites` (and their sub-tabs).
- `ai-memory` is NOT a top-level nav item (it lives inside the agent surfaces).
- No `/dashboard/transactions` route — deals pipeline + contracts compose that
  surface (mapped below).
- When the parity build deploys, the parity-mode nav must drop to the baseline
  tier only; this baseline records exactly what must disappear.

## Element inventory method (per competitor)

For every visible element, record: **meaning** (what it is) · **purpose**
(user goal served) · **appearance** (position, size, styling) · **description**
(labels/tooltips) · **function** (behavior on interaction) · **our parity
status** (DONE / GAP / SUPER-ONLY) · **variation notes** (how our alternative
implementation compares).

> **Honesty note:** the first-pass matrix below is drafted from product
> knowledge of these tools, not live scrapes (accounts are login-gated).
> Rows must be verified against live accounts before being marked DONE.
> Uncertain rows are marked `DRAFT-UNVERIFIED`.

## Matrix: navigation shell (all products share this skeleton)

| Element | Meaning | Purpose | Appearance | Function | Our status |
|---|---|---|---|---|---|
| Left sidebar nav | primary section switcher | reach any module in 1 click | fixed left, icons + labels | expands/collapses; highlights active | DONE (dashboard layout) |
| Top search bar | global search | find leads/contacts fast | top-center, ⌘K style | instant results dropdown | DONE (CommandPalette.tsx, code-verified) |
| Notifications bell | activity alerts | never miss follow-ups | top-right, badge count | dropdown recent items | DONE (NotificationDropdown.tsx + LeadAlertListener.tsx) |
| User/avatar menu | account + team | profile, seat, logout | top-right avatar | dropdown | DONE (seat label + logout) |
| Quick-add "+" | create anything fast | lead/deal/task create | top-right button | menu of create actions | DONE (New Deal etc.) |
| Pipeline board | deal stages | visual conversion flow | kanban columns | drag-drop between stages | DONE - board columns+cards existed inline in deals/page.tsx; drag-drop added 2026-12-09 (see correction note) |
| Task list | daily follow-ups | agent's action queue | list + due badges | complete/snooze | PARTIAL - /dashboard/tasks exists; snooze missing (verified 2026-12-09) |
| Settings area | configuration | workspace control | sidebar section | tabbed sub-pages | DONE (15 settings controls) |

## Matrix: Leads surface

| Element | Meaning | Purpose | Appearance | Function | Our status |
|---|---|---|---|---|---|
| Lead table | contact/lead list | see the pipeline at a glance | sortable columns, row density toggle | sort/filter/paginate; row click -> detail | DONE (LeadTableClient + bulk bar) |
| Quick filters (stage/source/agent) | list segmentation | focus on a slice | pill row above table | multi-select filters | GAP - no quick-filter code (verified 2026-12-09) |
| Bulk select + action bar | mass operations | act on many leads at once | checkbox column + sticky bar | assign/tags/plan/delete | DONE (4 bulk actions) |
| Lead detail header | person overview | who is this, at a glance | name + stage + contact buttons | call/email/SMS shortcuts | DONE (LeadDetailLayoutClient: 35 contact-action refs) |
| Activity timeline | history | know the full story | chronological feed | filterable, add-note inline | DONE (timeline events + filter logic, code-verified) |
| Smart-plan enrollment | automation attach | put lead on a cadence | dropdown in detail | enroll/unenroll | DONE (bulk + single) |
| AI parse / enrichment | auto-fill | less typing | parse button + suggestions | accept suggestions | DONE (ai-parse route) |

## Matrix: Deals / pipeline surface

| Element | Meaning | Purpose | Appearance | Function | Our status |
|---|---|---|---|---|---|
| Kanban board | stage visualization | see conversion flow | columns = stages, cards = deals | drag-drop moves stage | DONE - board existed inline (grep missed it: no 'kanban' token); drag-drop added |
| Deal cards | opportunity summary | scan value + next step | value, contact, age badge | click -> detail | DONE - cards existed inline in the board (title/contact/value/date) |
| Deal detail | full context | close the deal | tabs: overview/docs/requirements | edit, add stakeholders | DONE (deal-requirements + stakeholders routes) |
| Stage probabilities | forecasting | revenue projection | % per stage | editable by admin | GAP - lead scoring exists; deal-stage % does not |
| Offer drafting | paperwork speed | draft offers fast | offer-draft workflow entry | guided flow | DONE (workflows/offer-draft) |

## Matrix: Campaigns / marketing surface

| Element | Meaning | Purpose | Appearance | Function | Our status |
|---|---|---|---|---|---|
| Campaign list | automation inventory | manage cadences | list + status badges | pause/edit/duplicate | DONE (campaigns = SmartPlans) |
| Campaign builder | sequence design | create touch cadence | step list + delay controls | add/remove/reorder steps | PARTIAL - steps + SIMULATION sends exist; reorder missing |
| Send simulation | safety | preview before blast | simulate mode banner | dry-run sends | DONE (SIMULATION mode, fails loud) |
| Text codes / links | attribution | track source response | code manager | create/assign codes | DONE (marketing/text-codes) |
| Segments | audience targeting | who gets what | segment builder | rule-based lists | DONE (segments route) |

Status legend: **DONE** = parity or better, verified in our codebase ·
**DRAFT-UNVERIFIED** = row from product knowledge; verify against live
competitor accounts before marking done. Next passes: Inbox, Transactions,
Marketing studio, Reporting/Analytics, white-label pages.

## Matrix v3: Inbox surface
| * | inbox thread list + reply composer | unified communication channel | multi-pane email client | reply, forward, attach | PARTIAL - inbox page + Message model verified; composer/reply unverified | PARTIAL |
| * | missed-call / voicemail transcription panel | recover unreturned contact | cards with transcript | play audio, read transcript | GAP - voice stack is TTS + voice chat; no voicemail/transcription | GAP |

## Matrix v3: Transactions surface (no dedicated route — deals + contracts compose it)
| * | contract-to-close checklist | move a deal through escrow | milestone timeline | mark milestones done | deal requirements + contracts status (code-verified v2) | DONE |
| * | e-signature status | know if docs are signed | signed/pending badges | send for signature | parity bar is DocuSign-class; ours marks status (code-verified v2) | DONE |

## Matrix v3: Marketing studio surface
| * | AI creative studio (image/listing copy) | produce marketing assets | template gallery + generator | prompt -> asset | OUR lead innovation — generator with SIMULATION default; hidden tier | DONE (super-tier) |
| * | template editor | customize asset layouts | canvas with layers | drag, edit, export | GAP - no canvas editor; generator covers creation | GAP |

## Matrix v3: Reporting surface
| * | pipeline dashboard (KPIs, funnel) | see business health at a glance | widget grid with charts | filter by period | reporting route exists (code-verified) | DONE |
| * | agent leaderboard | compare team performance | ranked table | filter by metric | leaderboard route exists (code-verified) | DONE |
| * | custom report builder | slice data ad hoc | drag fields -> chart | save reports | GAP - reporting has fixed views only | GAP |

## Matrix v3: White-label / client-facing surfaces
| * | client portal | give clients their own view | branded portal login | docs, messages, tasks | /client-portal + /portal routes exist (code-verified) | DONE |
| * | agent websites (IDX-style) | public lead capture | template site + search | publish, capture leads | agent-websites + ai-creator (hidden tier, code-verified) | DONE (super-tier) |
| * | branded email footer/unsubscribe | compliant outbound identity | fixed footer block | compliance links | PARTIAL - branding API + portal footer exist; CAN-SPAM link unverified | PARTIAL |

## Parity gap list (code-verified 2026-12-09 — the build plan)

First evidence-backed inventory of what competitors have that we do NOT.
All rows above are now resolved (4 DONE, 5 PARTIAL, 7 GAP). Hidden-tier extras
stay behind the switch regardless.

| Priority | Gap | Competitor expectation | Notes |
|---|---|---|---|
| P1 | ~~kanban board + drag-drop~~ SHIPPED 2026-12-09 | every CRM in the set | board+cards pre-existed inline; native HTML5 drag-drop added (DealBoardDnd + deal-drag codec + tests) |
| ~~P1~~ | quick filters (stage, source, agent) | every CRM in the set | CHIPS SHIPPED 2026-12-09: status pills pre-existed; source+agent chip rows added (surfacing existing sidebar state). Residual: multi-select + deal-list chips |
| ~~P2~~ | stage probability settings | FUB, kvCORE, HubSpot | SHIPPED 2026-12-09: DealStageProbability model + migration, admin-gated settings panel on deals page, weighted pipeline projection in board footers |
| P2 | campaign step reorder | kvCORE, GHL | drag handles in the plan builder |
| P2 | custom report builder | HubSpot, BoomTown | fixed views exist; ad-hoc slicing does not |
| ~~P2~~ | task snooze | FUB, Wise Agent | SHIPPED 2026-12-09: snooze dropdown (later-today/tomorrow/next-week) on task rows. Deliberate semantics: snooze = reschedule dueDate (no new column - avoids the drifted-migration path; trade-off: original due date not preserved) |
| P3 | voicemail transcription | FUB, LionDesk | voice stack is TTS-only today |
| P3 | canvas template editor | GHL, Canva-class | generator exists (super-tier); editing does not |
| verify | inbox composer/reply send path | all | thread list verified |
| verify | CAN-SPAM unsubscribe in sent mail | all | branding infra exists |

### Correction note (2026-12-09)

An earlier sweep claimed "no kanban board or dnd code" — WRONG for the board:
the deals page renders stage columns + deal cards inline (no 'kanban'/'DealCard'
tokens, so the grep was pattern-blind). Only the drag-drop was missing. Lesson
recorded: absence-of-token greps prove nothing about absence-of-feature; read
the target page before claiming a GAP.

### Cross-model review record (2026-12-09)

The drag-drop feature was reviewed by three external models (the named
Gemini/Grok/ChatGPT keys are all dead at the provider; these were the live
channels): DeepSeek deepseek-chat, NVIDIA NIM nemotron-3.5-lightning-30b,
nemotron-3-ultra-550b. Consensus fixes applied: deprecated aria-dropeffect
removed, nested-drop stopPropagation, dragleave child-crossing flicker guard,
drop-race isPending guard, fromStage canonical validation, payload size cap,
MIME versioning. Rejected finding: "JSON.stringify injection" (same-page
dataTransfer is not an attacker channel; decode validates shape). Open item:
**keyboard accessibility for card moves** (all reviewers flagged drag-only UX) —
tracked in the gap list below.

| ~~P2~~ | keyboard fallback for card stage moves (all reviewers) | FUB, kvCORE | SHIPPED 2026-12-09: WAI keyboard DnD (Space pick up, arrows cycle stages, Enter drop, Escape cancel, aria-live announcements). Note: detail-page stage buttons were already a 2-hop keyboard path - verified before scoping |

### Correction note 2 (2026-12-09) - the pattern-blind grep trap, third occurrence

"Quick filters GAP" was ANOTHER over-claim: LeadTableClient already had
filterAgent/filterSource/filterOwner state, a filters sidebar, saved views, AND
a status chip row. The sweep greps missed all of it. Third occurrence (kanban
board, dnd patterns, now filters). Hard rule: **before claiming any feature
GAP, open the owning component and read its render - grep absence proves
nothing.** Delta actually shipped: source + agent chip rows (competitor-style
inline presentation of existing state).