/**
 * Task snooze date math (2026-12-09, parity element "complete/snooze" on the
 * task list — FUB/Wise Agent class).
 *
 * WHY this shape: snooze is implemented as a RESCHEDULE of `dueDate` rather
 * than a new `snoozedUntil` column. Rationale, deliberate: (a) the visible
 * competitor behavior — the task leaves today's queue and reappears at the
 * snooze horizon — is exactly what a due-date move produces; (b) a new column
 * would need a production schema change, and this repo's migration history is
 * drifted against the live DB (see DEPLOY.md "Migrations vs the live DB") so
 * every schema change is now a manual targeted-DDL operation — not worth it
 * for preserving the original due date. Trade-off recorded in PARITY.md.
 *
 * Pure (no Date.now() call inside the default path is passed in) so the
 * preset math is unit-testable and immune to clock skew in tests.
 */

export const SNOOZE_PRESETS = [
  { id: 'later-today', label: 'Later today' },
  { id: 'tomorrow', label: 'Tomorrow morning' },
  { id: 'next-week', label: 'Next week' },
] as const;

export type SnoozePreset = (typeof SNOOZE_PRESETS)[number]['id'];

export function isSnoozePreset(value: string): value is SnoozePreset {
  return SNOOZE_PRESETS.some((p) => p.id === value);
}

/**
 * Compute the new due date for a snooze preset.
 * - later-today: +4 hours from now (keeps it in today's queue if the workday allows)
 * - tomorrow:    9:00 AM the next calendar day
 * - next-week:   9:00 AM seven calendar days out
 * `from` anchors all math (callers pass new Date()).
 */
export function snoozeDueDate(preset: SnoozePreset, from: Date): Date {
  const d = new Date(from.getTime());
  switch (preset) {
    case 'later-today':
      return new Date(d.getTime() + 4 * 60 * 60 * 1000);
    case 'tomorrow': {
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 9, 0, 0, 0);
      return next;
    }
    case 'next-week': {
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7, 9, 0, 0, 0);
      return next;
    }
  }
}
