/**
 * UI mode — the "flip a switch" mechanism behind the UI Parity Doctrine
 * (docs/UI_PARITY.md, standing directive 2026-12-09).
 *
 * WHY: the product keeps every superior/unique capability BUILT and TESTED, but the default
 * presentation is competitor parity so any evaluator sees we match the market. This module is
 * the single source of truth for which layer a surface renders.
 *
 * Design decisions:
 * - **Default is 'parity'** — the honest default. If configuration is missing or broken, the
 *   user sees the conservative market-matching view, never an unreviewed innovation surface.
 * - **Per-feature overrides, not all-or-nothing** — `UI_FEATURES` can reveal specific
 *   capabilities (e.g. 'smart-plans') while the rest of the UI stays in parity view. This is
 *   how sales demos "flip a switch" for one killer feature without exposing an unfinished
 *   surface next to it.
 * - **Both variants always ship** — hiding is visibility, never deletion. Test suites pin both.
 * - Reads are env-only for now (server-side rendering decisions). A tenant-level flag map
 *   (white-label per-brand control) is the planned extension; see UI_PARITY.md "mechanism".
 */

export type UiMode = 'parity' | 'innovation';

const VALID_MODES: readonly UiMode[] = ['parity', 'innovation'];

function normalizeMode(raw: string | undefined): UiMode {
  // Unknown values fall back to 'parity' — a typo must never silently expose the innovation
  // layer (fail-closed toward the reviewed default view).
  return VALID_MODES.includes(raw as UiMode) ? (raw as UiMode) : 'parity';
}

/** Global UI mode. `UI_MODE=innovation` reveals the innovation layer everywhere. */
export function getUiMode(): UiMode {
  return normalizeMode(process.env.UI_MODE);
}

/** True when surfaces should render the competitor-parity layout (the default). */
export function isParityMode(): boolean {
  return getUiMode() === 'parity';
}

/**
 * Per-feature visibility. In innovation mode every feature is visible. In parity mode only
 * features explicitly revealed via `UI_FEATURES` (comma-separated ids) are visible.
 *
 * Feature ids are lowercase kebab-case and stable — they are configuration surface, so they
 * get pinned by tests (tests/ui-mode.test.mts) and must not be renamed casually.
 */
export function isFeatureVisible(featureId: string): boolean {
  if (getUiMode() === 'innovation') return true;
  const revealed = (process.env.UI_FEATURES ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return revealed.includes(featureId.trim().toLowerCase());
}
