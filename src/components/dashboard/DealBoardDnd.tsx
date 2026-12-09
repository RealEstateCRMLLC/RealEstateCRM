'use client';

/**
 * Client-side drag-drop + keyboard-move wrappers for the deal kanban board
 * (2026-12-09; keyboard layer added same day after the 3-model review's a11y
 * finding — every reviewer flagged that the board was drag-only).
 *
 * WHY: the deals page is a SERVER component, so the HTML5 drag events
 * (onDragStart / onDragOver / onDrop) need client islands. These wrappers are
 * the only client pieces: `DraggableDealCard` makes a card draggable AND
 * keyboard-grabbable; `DroppableStageColumn` makes a column a drop target;
 * `DealGrabProvider` owns the keyboard "picked up a card" state shared between
 * the two.
 *
 * Structural notes / side effects:
 * - The stage write intentionally goes through the SAME action the rest of the
 *   app uses: one code path for stage changes means the activity trail and the
 *   stage whitelist cannot be bypassed by either input method.
 * - Keyboard interaction (WAI-ARIA drag-and-drop pattern): Tab to a card,
 *   Space/Enter picks it up, ArrowLeft/ArrowRight chooses the target column,
 *   Enter/Space drops, Escape cancels. A polite live region announces each
 *   step so screen-reader users get the same feedback drag users see as motion.
 *   (A keyboard path also exists via the deal detail page's stage buttons; this
 *   makes the BOARD itself complete rather than a 2-hop detour.)
 * - router.refresh() re-renders the server page after a successful move; the
 *   highlight clears in all cases via the finally-style reset below.
 * - Same-column drops are filtered by `shouldMoveDeal` (see lib/deal-drag.ts)
 *   so dragging a card around its own column doesn't spam the activity log.
 * - React 19 note: async startTransition is valid here (react 19.2.x); under
 *   React 18 this would need useActionState instead.
 */
import {
  createContext,
  useCallback,
  useContext,
  useState,
  useTransition,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { useRouter } from 'next/navigation';
import { updateDealStageAction } from '@/lib/actions/deal-actions';
import {
  DEAL_DRAG_MIME,
  encodeDealDrag,
  decodeDealDrag,
  shouldMoveDeal,
  nextStageInCycle,
} from '@/lib/deal-drag';
import { DEAL_STAGE_IDS, DEAL_STAGES } from '@/lib/deal-stages';

/* ------------------------------------------------------------------ */
/* Keyboard grab state (shared by cards and columns)                    */
/* ------------------------------------------------------------------ */

interface GrabState {
  dealId: string;
  fromStage: string;
  /** Column the keyboard user is currently pointing at. */
  targetStage: string;
}

interface GrabContextValue {
  grab: GrabState | null;
  pickUp: (dealId: string, fromStage: string) => void;
  cycleTarget: (direction: -1 | 1) => void;
  cancel: () => void;
  /** Returns the move result so the card can await + refresh. */
  performDrop: (dealId: string, toStage: string) => Promise<void>;
  isPending: boolean;
  announcement: string;
}

const GrabContext = createContext<GrabContextValue | null>(null);

/** Outside the provider (e.g. storybook/tests) fall back to inert no-ops so
 * cards still render — matches FeatureModeContext's fallback philosophy. */
function useGrab(): GrabContextValue {
  return (
    useContext(GrabContext) ?? {
      grab: null,
      pickUp: () => {},
      cycleTarget: () => {},
      cancel: () => {},
      performDrop: async () => {},
      isPending: false,
      announcement: '',
    }
  );
}

export function DealGrabProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [grab, setGrab] = useState<GrabState | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [isPending, startTransition] = useTransition();

  const pickUp = useCallback((dealId: string, fromStage: string) => {
    setGrab({ dealId, fromStage, targetStage: fromStage });
    setAnnouncement(
      `Picked up deal. Currently in ${label(fromStage)}. Left and right arrows choose a stage, Enter drops, Escape cancels.`,
    );
  }, []);

  const cycleTarget = useCallback((direction: -1 | 1) => {
    setGrab((g) => {
      if (!g) return g;
      const next = nextStageInCycle(g.targetStage, direction);
      setAnnouncement(`Target ${label(next)}.`);
      return { ...g, targetStage: next };
    });
  }, []);

  const cancel = useCallback(() => {
    setGrab(null);
    setAnnouncement('Move cancelled.');
  }, []);

  const performDrop = useCallback(
    async (dealId: string, toStage: string) => {
      // startTransition covers the async action so `isPending` is truthful —
      // the card/column guards rely on it to block racing drops.
      startTransition(async () => {
        const result = await updateDealStageAction(dealId, toStage);
      // Fail loud-in-console at minimum: the action returns {error} strings and
      // the board would otherwise silently not move (the silent-failure class
      // this codebase has been purging).
      if (result?.error) {
        console.error('Deal stage move failed:', result.error);
        setAnnouncement(`Move failed: ${result.error}`);
      } else {
        setAnnouncement(`Deal moved to ${label(toStage)}.`);
      }
      setGrab(null);
      router.refresh();
      });
    },
    [router],
  );

  return (
    <GrabContext.Provider
      value={{ grab, pickUp, cycleTarget, cancel, performDrop, isPending, announcement }}
    >
      {children}
      {/* Polite live region: the screen-reader channel for the keyboard DnD flow. */}
      <div aria-live="polite" className="sr-only" data-testid="deal-grab-announce">
        {announcement}
      </div>
    </GrabContext.Provider>
  );
}

function label(stageId: string): string {
  return DEAL_STAGES.find((s) => s.id === stageId)?.label ?? stageId;
}

/* ------------------------------------------------------------------ */
/* Cards                                                               */
/* ------------------------------------------------------------------ */

/** Wraps a deal card: draggable, keyboard-grabbable, stamps dealId + fromStage. */
export function DraggableDealCard({
  dealId,
  fromStage,
  children,
}: {
  dealId: string;
  fromStage: string;
  children: ReactNode;
}) {
  const { grab, pickUp, cycleTarget, cancel, performDrop, isPending } = useGrab();
  const isGrabbed = grab?.dealId === dealId;

  const onDragStart = (e: DragEvent<HTMLDivElement>) => {
    e.dataTransfer.setData(DEAL_DRAG_MIME, encodeDealDrag({ dealId, fromStage }));
    // Some browsers refuse to initiate a drag without text/plain data.
    e.dataTransfer.setData('text/plain', dealId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!isGrabbed) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault(); // Enter would otherwise follow the title link.
        pickUp(dealId, fromStage);
      }
      return;
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      cycleTarget(-1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      cycleTarget(1);
    } else if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (!isPending && grab && shouldMoveDeal({ dealId, fromStage: grab.fromStage }, grab.targetStage)) {
        void performDrop(dealId, grab.targetStage);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onKeyDown={onKeyDown}
      tabIndex={0}
      role="button"
      aria-pressed={isGrabbed}
      aria-label={`Move deal: pick up or drop. ${isGrabbed ? 'Picked up. Arrows choose the stage.' : ''}`}
      data-grabbed={isGrabbed ? 'true' : 'false'}
      className={`cursor-grab active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-primary rounded-lg ${
        isGrabbed ? 'ring-2 ring-primary' : ''
      }`}
    >
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Columns                                                             */
/* ------------------------------------------------------------------ */

/**
 * Wraps a stage column: accepts drops, shows a ring highlight while a card
 * hovers (mouse) or is targeted (keyboard), and fires the stage change on drop.
 */
export function DroppableStageColumn({
  stageId,
  children,
}: {
  stageId: string;
  children: ReactNode;
}) {
  const { grab, performDrop, isPending } = useGrab();
  const [dragOver, setDragOver] = useState(false);
  const isKeyboardTarget = grab !== null && grab.targetStage === stageId;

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
    void performDrop(payload.dealId, stageId);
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
      data-keyboard-target={isKeyboardTarget ? 'true' : 'false'}
      data-pending={isPending ? 'true' : 'false'}
      className={
        'w-80 flex flex-col border border-border rounded-xl transition-colors ' +
        (dragOver || isKeyboardTarget
          ? 'ring-2 ring-primary border-primary/60 bg-primary/5'
          : 'bg-muted/10')
      }
    >
      {children}
    </div>
  );
}

/** Re-export for pages that want to wrap a whole board region. */
export { DEAL_STAGE_IDS };
