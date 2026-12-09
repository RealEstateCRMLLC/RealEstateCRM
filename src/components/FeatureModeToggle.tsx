'use client';

import { useFeatureMode } from '@/components/FeatureModeContext';
import { getEnhancedFeatures } from '@/lib/featureParity';

/**
 * The "flip a switch" control (owner directive: Parity-First Progressive Disclosure).
 * Toggles the customer-facing UI between STANDARD (default — match the competitors'
 * layout/mental model so there is zero friction) and ADVANCED (our full, superior
 * feature set behind a clean flag — never deleted, never cluttering the baseline).
 * Placed in the dashboard nav so an operator can demonstrate live that "we do what
 * they do by default, and when we flip a switch we do much more."
 *
 * Per the owner's zero-ambiguity rule, this advanced toggle carries an explicit
 * tooltip (title) explaining what flipping does, plus a sub-line with the live count
 * of capabilities being hidden/revealed.
 */
export function FeatureModeToggle() {
  const { mode, toggle } = useFeatureMode();
  const enhancedCount = getEnhancedFeatures().length;
  const isEnhanced = mode === 'enhanced';

  return (
    <button
      onClick={toggle}
      aria-pressed={isEnhanced}
      title={
        isEnhanced
          ? 'Advanced view is on: every capability is shown, including our beyond-competition set. Turn it off to see the clean, competitor-matched Standard view.'
          : 'Standard view is on: the layout matches competing products for zero friction. Turn it on to reveal our advanced, beyond-competition capabilities.'
      }
      className="w-full rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-2 text-left transition-all hover:bg-primary/10"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-[0.12em] text-primary">
          {isEnhanced ? 'Advanced view' : 'Standard view'}
        </span>
        {/* Physical switch affordance: tracks the mode so the state is obvious at a glance. */}
        <span
          className={
            'relative h-4 w-7 rounded-full transition-colors ' +
            (isEnhanced ? 'bg-primary' : 'bg-muted-foreground/30')
          }
        >
          <span
            className={
              'absolute top-0.5 h-3 w-3 rounded-full bg-white transition-all ' +
              (isEnhanced ? 'left-3.5' : 'left-0.5')
            }
          />
        </span>
      </div>
      <p className="mt-1 text-[9px] leading-tight text-muted-foreground">
        {isEnhanced
          ? `Advanced view — all ${enhancedCount} beyond-competition capabilities shown.`
          : `Standard competitor-matched view. Flip to reveal ${enhancedCount} advanced capabilities.`}
      </p>
    </button>
  );
}
