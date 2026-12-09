/**
 * Deal kanban drag-drop payload codec (2026-12-09).
 *
 * WHY: the deal board rendered columns + cards but had no drag-drop (parity gap
 * P1 — every CRM in the competitor set moves deals between stages by dragging).
 * HTML5 native drag events carry a string payload; this module is the pure,
 * unit-testable contract for that string so the client component and the drop
 * handler cannot drift apart. Kept out of the client component so it stays
 * testable under node:test without a DOM.
 *
 * Structural note: the actual stage write goes through
 * `updateDealStageAction` (validated + activity-logged + revalidating) — this
 * module never touches persistence, it only decides WHETHER a drop should fire.
 */
import { isDealStage, DEAL_STAGE_IDS } from './deal-stages.ts';

/**
 * dataTransfer MIME — custom type keeps drops from colliding with text/plain drags.
 * Versioned so a future drag feature (tasks? contacts?) cannot silently interleave
 * payloads against this one (NIM-Lightning review, 2026-12-09).
 */
export const DEAL_DRAG_MIME = 'application/x-deal-drag-v1';

/** Payload cap: drag payloads are tiny by construction; anything huge is hostile
 * or corrupt, and JSON.parse on garbage-large strings stalls the main thread. */
const MAX_PAYLOAD_CHARS = 2000;

export interface DealDragPayload {
  dealId: string;
  /** Stage the card was dragged FROM — used to no-op same-column drops. */
  fromStage: string;
}

export function encodeDealDrag(payload: DealDragPayload): string {
  return JSON.stringify(payload);
}

/** Decode a drop payload. Returns null for anything malformed or hostile. */
export function decodeDealDrag(raw: string | null | undefined): DealDragPayload | null {
  if (!raw || raw.length > MAX_PAYLOAD_CHARS) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DealDragPayload>;
    if (typeof parsed?.dealId !== 'string' || !parsed.dealId) return null;
    if (typeof parsed?.fromStage !== 'string' || !parsed.fromStage) return null;
    return { dealId: parsed.dealId, fromStage: parsed.fromStage };
  } catch {
    return null;
  }
}

/**
 * Keyboard fallback support (2026-12-09, from the 3-model review's a11y finding):
 * cycles the target stage left/right through DEAL_STAGES for the pick-up-then-
 * drop keyboard interaction. Pure so it stays unit-testable without a DOM.
 */
export function nextStageInCycle(fromStage: string, direction: -1 | 1): string {
  const ids = DEAL_STAGE_IDS;
  const idx = ids.indexOf(fromStage);
  // Unknown origin stage starts at the first column rather than no-op'ing —
  // a keyboard user must never be dead in the water.
  const start = idx === -1 ? 0 : idx;
  return ids[(start + direction + ids.length) % ids.length];
}

/**
 * Whether a drop should fire a stage change. Same-column drops are no-ops
 * (they'd spam activity log entries), and both stages must be canonical —
 * defense in depth on top of the action's own whitelist. fromStage validation
 * added after cross-model review (Nemotron x2 agreed: a malformed drag source
 * could otherwise spoof its origin and defeat the no-op check).
 */
export function shouldMoveDeal(payload: DealDragPayload, toStage: string): boolean {
  return isDealStage(toStage) && isDealStage(payload.fromStage) && payload.fromStage !== toStage;
}
