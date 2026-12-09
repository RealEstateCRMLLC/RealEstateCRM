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
| Top search bar | global search | find leads/contacts fast | top-center, ⌘K style | instant results dropdown | DRAFT-UNVERIFIED |
| Notifications bell | activity alerts | never miss follow-ups | top-right, badge count | dropdown recent items | DRAFT-UNVERIFIED |
| User/avatar menu | account + team | profile, seat, logout | top-right avatar | dropdown | DONE (seat label + logout) |
| Quick-add "+" | create anything fast | lead/deal/task create | top-right button | menu of create actions | DONE (New Deal etc.) |
| Pipeline board | deal stages | visual conversion flow | kanban columns | drag-drop between stages | DRAFT-UNVERIFIED |
| Task list | daily follow-ups | agent's action queue | list + due badges | complete/snooze | DRAFT-UNVERIFIED |
| Settings area | configuration | workspace control | sidebar section | tabbed sub-pages | DONE (15 settings controls) |

(Next passes fill Leads, Deals, Campaigns, Marketing, Reporting, Inbox,
Transactions, Reports/Analytics per competitor, row by row.)
