# MCP Surface Contract — main vs apps/aicrm (2026-12-02, v0.67.95)

> Reconciliation of the drift noted in `MEMORY.md`. Extracted from the two server registries:
> `src/lib/mcp/server.ts` (main, server name `agentcore-crm`, 11 tools, JSON-RPC 2024-11-05) and
> `apps/aicrm/src/lib/mcp/server.ts` (12 tools). **Names are client contracts** — external MCP clients
> bind to them, so nothing here is renamed under the feature freeze. This document makes the drift
> deliberate and specified instead of an unknown.

## Shared tools (7) — identical names, both surfaces

| Tool              | Purpose                   |
| ----------------- | ------------------------- |
| `create_contact`  | Create a contact record   |
| `create_task`     | Create a task             |
| `get_contact`     | Fetch one contact         |
| `list_contacts`   | List contacts             |
| `list_tasks`      | List tasks                |
| `log_activity`    | Write a timeline activity |
| `search_contacts` | Search contacts           |

## Semantic pairs (2) — same capability, different names

| main (`agentcore-crm`) | apps/aicrm            | Note                                          |
| ---------------------- | --------------------- | --------------------------------------------- |
| `summarize_workspace`  | `summarize_brokerage` | Same rollup; aicrm uses real-estate branding  |
| `update_lead_status`   | `update_lead_stage`   | Same mutation; "status" vs "stage" vocabulary |

## main-only (2)

| Tool             | Note                   |
| ---------------- | ---------------------- |
| `find_tools`     | Generic tool discovery |
| `list_all_tools` | Full tool enumeration  |

## apps/aicrm-only (3)

| Tool                      | Note                                                   |
| ------------------------- | ------------------------------------------------------ |
| `hypernexus_search_tools` | HyperNexus catalog search (the INTEGRATION.md surface) |
| `hypernexus_swarm`        | Swarm orchestration via the HyperNexus kernel          |
| `list_properties`         | Real-estate listings — genuinely aicrm domain          |

## Reconciliation plan (post-pilot, owner-gated)

1. Promote a single shared tool registry (names + inputSchemas) into `src/lib/mcp/`, imported by both
   surfaces — the schemas have already drifted independently and only the names were compared here.
2. Keep BOTH names of each semantic pair as aliases for one release cycle (deprecation notice in the tool
   description), then collapse. Renaming without aliases breaks bound clients.
3. Decide whether the HyperNexus pair belongs in main at all (it couples the tool surface to the kernel) —
   if yes, ship `find_tools` as the single discovery entry and retire `hypernexus_search_tools`.
4. Add a cross-surface contract test (name parity + schema hash) so the drift cannot silently return.

Until then: the divergence above is INTENTIONAL and SPECIFIED — not a gap.
