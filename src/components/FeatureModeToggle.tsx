'use client';

import { useFeatureMode } from '@/components/FeatureModeContext';
import { getEnhancedFeatures } from '@/lib/featureParity';

/**
 * The "flip a switch" control (owner directive): toggles the customer-facing UI
 * between COMPETITOR PARITY (baseline features only) and ENHANCED (our full, superior
 * feature set). Placed in the dashboard nav so an operator can demonstrate live that
 * "we do what they do by default, and when we flip a switch we do much more."
 *
 * The label states the current mode plainly and the sub-line shows how many enhanced
 * features are hidden/revealed, so the switch is self-explanatory without a tooltip.
 */
export function FeatureModeToggle() {
  const { mode, toggle } = useFeatureMode();
  const enhancedCount = getEnhancedFeatures().length;
  const isEnhanced = mode === 'enhanced';

  return (
    <button
      onClick={toggle}
      aria-pressed={isEnhanced}
      className="w-full rounded-lg border border-primary/25 bg-primary/5 px-2.5 py-2 text-left transition-all hover:bg-primary/10"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-[0.12em] text-primary">
          {isEnhanced ? 'Enhanced view' : 'Competitor parity'}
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
          ? `All features shown — including our ${enhancedCount} beyond-competition capabilities.`
          : `Showing competitor parity. Flip to reveal ${enhancedCount} enhanced features.`}
      </p>
    </button>
  );
}
