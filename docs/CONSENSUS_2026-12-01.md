# Multi-Model Consensus — RealEstateCRM State & Direction (2026-12-01)

_Coordination: pi/mimo-v2.6-pro lane, via msedge CDP :9222. Legs: muse.ai RealEstateCRM sidechat (Bobbi, coordinator) + Google Gemini + ChatGPT. The fleet's lanes share the CDP browser, so two of the three web legs were queued behind parallel consensus rounds (AngelAgent/IronBeat, UnitedBeats); ChatGPT's leg had not landed at decision time and its deltas are to be folded in when it does. Consensus is recorded as ADOPTED by convergence of the legs that landed; per the standing gate, owner rulings still trump._

## Leg positions (verbatim intent)

**Gemini** (answering the same question structure): stop feature work; ship proof; unplug the money path first. Cut list: freeze feature backlogs, pause expansion work, zero new integrations pre-revenue. Named risk: **cognitive overload at contact** — the product is too sprawling for a cold stranger; demos must hide 90% of the machinery behind one simple hook.

**Bobbi (coordinator doctrine)**: "polish is for the second tenant — there is no first tenant yet"; the top _buildable_ item is a **tenant-zero dry run** (provision as a real pilot would, run the promise against the clock, log what breaks); agent work should target "making the first yes survivable"; security/tenant isolation is **step zero, not step N**; the owner is not the constraint — **one signed pilot + first collected dollar is**; signed ≠ funded.

**ChatGPT**: pending at decision time (browser lane contention). Deltas to fold in on landing.

## The consensus (adopted)

1. **Biggest risk is not engineering.** It is business activation (Hank pilot unsigned, $0 collected) plus first-real-client data exposure. The repo's engineering risk (cross-workspace isolation) was burned down in v0.67.1–.39; keep the audit lens but stop treating more hardening as the bottleneck.
2. **Feature freeze.** No new features, sectors, languages, or Tier-2 integrations. Billing stays disarmed until the owner pricing ruling.
3. **Dev lanes do only "first-yes-survivable" work**: tenant-zero dry runs, demo-kit polish, docs accuracy, pilot-blocking defect fixes.
4. **One owner decision queue** (docs/OWNER_DECISIONS.md) instead of scattered asks: Hank signature, Tier-1 keys, pricing ruling (README/checkout vs Nov 16 ruling), CP login, Redis, small calls.
5. **Named risks**: first-real-client data exposure (Bobbi's standard: step zero), signed≠funded cash timing, cognitive overload at contact (demo must be one simple hook), Hetzner disk 86%.

**Cut list**: Universal CRM expansion, gold-plated release/repro polish, CP rebuild, new integrations, billing arm-up.

## Execution (this session)

- `docs/OWNER_DECISIONS.md` — the decision queue for Robert.
- `deploy/tenant-zero-dry-run.mjs` — repeatable pilot-workflow acceptance probe (29 flows: public surfaces, 10 dashboard pages, data APIs, CSV export, lead write probe, MCP handshake, 5 sub-app mounts, portal).
- **First dry-run result (2026-12-01): 29/29 PASS** — sign-in 583ms, all other flows 30–324ms. No breakage; one labeled test lead (`source=TENANT_ZERO_DRY_RUN`, test.local address) left as probe data.
