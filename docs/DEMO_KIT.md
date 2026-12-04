# Demo Kit — RealEstateCRM (v0.67.45)

_Purpose (from the 2026-12-01 consensus): the product is sprawling (70 pages, 90 routes, 17 sectors, 16 languages) and demos that show all of it lose the room. Gemini's leg named the risk: **cognitive overload at contact**. This kit is the "one simple hook" version — show a customer problem being solved, not an architectural tour._

## The one hook (say this first, in under 30 seconds)

> "Your leads come in from five places and fall through the cracks. This puts every lead, every follow-up, and every contract on one screen — and the system nags _you_ before things go cold. It's live right now; I'll show you your exact workflow in it."

That's it. Not AI. Not 17 sectors. Not 16 languages. **Nothing goes cold.**

## The 5-minute walk (one path, no detours)

| #   | Screen                        | Story beat                                                                | Time |
| --- | ----------------------------- | ------------------------------------------------------------------------- | ---- |
| 1   | `/dashboard`                  | "This is the morning view: what's hot, what's late, what's on me today."  | 30s  |
| 2   | `/dashboard/leads`            | Pick ONE lead. "Lead comes in — watch."                                   | 20s  |
| 3   | `/dashboard/leads` → add task | "Set the follow-up. The system won't let it die silently."                | 40s  |
| 4   | `/dashboard/campaigns`        | "Same lead enters the 12-day fire sequence. One click."                   | 40s  |
| 5   | `/dashboard/deals`            | "It becomes a deal. Drag the stage — see the timeline move."              | 40s  |
| 6   | `/dashboard/contracts`        | "Offer to close, e-signable."                                             | 30s  |
| 7   | `/portal`                     | "Your _client_ sees only this — clean, white-label, on your domain."      | 30s  |
| 8   | Back to dashboard             | "Everything that just happened is on the timeline. Nothing fell through." | 20s  |

**Close:** "Setup is $500, then $500 a month. We load your leads and it's running in days, not quarters."

## What to show ONLY if asked

- Universal CRM (17 sectors / 16 langs): say "we built it for teams like yours in any market" — do NOT tour it.
- Trust funnels / TSF: only if the buyer is an investor/broker — "there's a property-trust flow too."
- AI features: mention, don't demo. AI without keys is in simulation mode; say "AI assist is in the box, we switch it on with your keys."
- Workflows tab: only for ops-minded buyers ("intake automation").

## What NOT to say

- ❌ Any pricing except the canon ($500 setup + $500/mo pilot; $150 consult for smaller asks). Never the unapproved $5k form.
- ❌ "Beta", "test data", "almost". The system is live and honest — demo it that way.
- ❌ Internals: PM2, sub-apps, MCP, workspaces, the audit history. The buyer buys "nothing goes cold", not the stack.

## Demo-day checklist

- [ ] Prod green before the call: `node deploy/tenant-zero-dry-run.mjs` (expect 29/29), `node deploy/smoke-auth.mjs`, and `node deploy/isolation-probe.mjs` (expect 6/6 HOLD), `node deploy/verify-live-prod.mjs` (expect ALL LIVE PRODUCTION CHECKS PASSED — the unapproved-price guard).
- [ ] Pre-warm the site (first hit can be slow; open the dashboard once before screen-share).
- [ ] Seed realistic data: `node deploy/seed-demo.mjs` (dry run) → `--apply` when ready. Rows land in the caller's workspace labeled `source=DEMO_KIT_SEED` (reserved example.com emails / 555-01xx phones — realistic but never routable; filter on the source label to clean up).
- [ ] Clean the sidebar: Sidebar Preferences → hide anything not on this path.
- [ ] One path only: if something breaks, skip it — do not debug live.

## Fallbacks (if something fails mid-demo)

- Page error → jump to the portal screen ("let me show you what the client sees") and come back.
- Slow load → narrate ("it's pulling everything your team did on this file") — 1s is fine, don't apologize past 3s.
- Total outage → the honest line: "This is a live system on real infrastructure; it just went down in front of you — that's what uptime talk is for. I'll follow up with a recorded walk-through in an hour." Then actually do it.
