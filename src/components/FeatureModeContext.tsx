'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { resolveUiFeatureMode, type UiFeatureMode } from '@/lib/featureParity';

/**
 * Feature-mode runtime context — the live "flip a switch" (owner directive).
 *
 * WHY: `featureParity.ts` resolves the mode from the ENV (parity by default), which
 * is correct for the server/build but cannot be flipped at RUNTIME — an operator
 * could not demonstrate "we show competitor parity now, watch us reveal more" without
 * a rebuild. This context wraps the env-resolved default in client state so a toggle
 * can switch between `parity` and `enhanced` live, with no redeploy. The env default
 * still governs what a fresh session starts in (parity unless UI_FEATURE_MODE=enhanced);
 * this only adds the in-session override.
 *
 * Deliberately session-scoped (not persisted): the switch is a demonstration/operations
 * control, not a user preference that should silently follow a user across sessions. A
 * fresh load returns to the env default (parity), which is the safe resting state.
 */

interface FeatureModeContextValue {
  mode: UiFeatureMode;
  setMode: (m: UiFeatureMode) => void;
  toggle: () => void;
}

const FeatureModeContext = createContext<FeatureModeContextValue | null>(null);

export function FeatureModeProvider({ children }: { children: ReactNode }) {
  // Default to the env-resolved mode (parity unless explicitly armed to enhanced).
  const [mode, setMode] = useState<UiFeatureMode>(() => resolveUiFeatureMode());
  const toggle = () => setMode((m) => (m === 'parity' ? 'enhanced' : 'parity'));
  return (
    <FeatureModeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </FeatureModeContext.Provider>
  );
}

/**
 * Read the live feature mode. Falls back to the env-resolved mode when no provider is
 * mounted (e.g. a component rendered outside the dashboard tree) so the parity default
 * is always safe and never throws.
 */
export function useFeatureMode(): FeatureModeContextValue {
  const ctx = useContext(FeatureModeContext);
  if (ctx) return ctx;
  const mode = resolveUiFeatureMode();
  return { mode, setMode: () => {}, toggle: () => {} };
}
