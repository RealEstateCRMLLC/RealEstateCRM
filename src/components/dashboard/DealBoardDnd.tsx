'use client';

/**
 * Client-side drag-drop wrappers for the deal kanban board (2026-12-09).
 *
 * WHY: the deals page is a SERVER component, so the HTML5 drag events
 * (onDragStart / onDragOver / onDrop) need client islands. These two wrappers
 * are the only client pieces: `DraggableDealCard` makes a card draggable and
 * stamps the payload; `DroppableStageColumn` makes a column a drop target and
 * routes the drop through the existing validated server action
 * (updateDealStageAction — whitelist + activity log + revalidate).
 *
 * Structural notes / side effects:
 * - The stage write intentionally goes through the SAME action the rest of the
 *   app uses: one code path for stage changes means the activity trail and the
 *   stage whitelist cannot be bypassed by the drag UI.
 * - router.refresh() re-renders the server page after a successful move; the
 *   optimistic highlight clears in all cases via the finally block.
 * - Same-column drops are filtered by `shouldMoveDeal` (see lib/deal-drag.ts)
 *   so dragging a card around its own column doesn't spam the activity log.
 */
import { useState, useTransition, type DragEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { updateDealStageAction } from '@/lib/actions/deal-actions';
import {
  DEAL_DRAG_MIME,
  encodeDealDrag,
  decodeDealDrag,
  shouldMoveDeal,
} from '@/lib/deal-drag';

/** Wraps a deal card: draggable, stamps dealId + fromStage into the drag payload. */
export function DraggableDealCard({
  dealId,
  fromStage,
  children,
}: {
  dealId: string;
  fromStage: string;
  children: ReactNode;
}) {
  const onDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(DEAL_DRAG_MIME, encodeDealDrag({ dealId, fromStage }));
    // Some browsers refuse to initiate a drag without text/plain data.
    e.dataTransfer.setData('text/plain', dealId);
    e.dataTransfer.effectAllowed = 'move';
  };

  return (
    <div draggable onDragStart={onDragStart} className="cursor-grab active:cursor-grabbing">
      {children}
    </div>
  );
}

/**
 * Wraps a stage column: accepts drops, shows a ring highlight while a card
 * hovers over it, and fires the stage change on drop.
 */
export function DroppableStageColumn({
  stageId,
  children,
}: {
  stageId: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [dragOver, setDragOver] = useState(false);

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    // Nested drop targets (card inside column inside row) would otherwise all
    // fire on the same drop — duplicate activity-log entries + write races
    // (DeepSeek review, 2026-12-09).
    e.stopPropagation();
    setDragOver(false);
    // Fast successive drops race the server action; startTransition does NOT
    // serialize async work (DeepSeek review). Skip while one is in flight.
    if (isPending) return;
    const payload = decodeDealDrag(e.dataTransfer.getData(DEAL_DRAG_MIME));
    if (!payload || !shouldMoveDeal(payload, stageId)) return;
    // NOTE: async startTransition is a React 19 feature (repo runs react 19.2.x);
    // under React 18 this would need useActionState instead (Nemotron-Ultra
    // review flagged the pattern; verified correct for this React version).
    startTransition(async () => {
      const result = await updateDealStageAction(payload.dealId, stageId);
      // Fail loud-in-console at minimum: the action returns {error} strings and
      // the board would otherwise silently not move (the silent-failure class
      // this codebase has been purging).
      if (result?.error) console.error('Deal stage move failed:', result.error);
      router.refresh();
    });
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        // dragleave fires when the pointer crosses INTO a child (cards grid),
        // which strobes the highlight. Only treat as "left" when the pointer
        // actually exits this column (DeepSeek review, 2026-12-09).
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragOver(false);
      }}
      onDrop={onDrop}
      data-drag-over={dragOver ? 'true' : 'false'}
      data-pending={isPending ? 'true' : 'false'}
      className={
        'w-80 flex flex-col border border-border rounded-xl transition-colors ' +
        (dragOver ? 'ring-2 ring-primary border-primary/60 bg-primary/5' : 'bg-muted/10')
      }
    >
      {children}
    </div>
  );
}
