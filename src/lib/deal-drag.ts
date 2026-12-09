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
import { isDealStage } from './deal-stages.ts';

/** dataTransfer MIME — custom type keeps drops from colliding with text/plain drags. */
export const DEAL_DRAG_MIME = 'application/x-deal-drag';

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
  if (!raw) return null;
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
 * Whether a drop should fire a stage change. Same-column drops are no-ops
 * (they'd spam activity log entries), and only canonical stages are accepted —
 * defense in depth on top of the action's own whitelist.
 */
export function shouldMoveDeal(payload: DealDragPayload, toStage: string): boolean {
  return isDealStage(toStage) && payload.fromStage !== toStage;
}
