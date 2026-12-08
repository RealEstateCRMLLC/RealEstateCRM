// Deterministic display formatting (2026-12-02)
// WHY THIS EXISTS: bare toLocaleString()/toLocaleDateString()/toLocaleTimeString()
// format with the RUNTIME's default locale and timezone. The server (Node in the
// deploy container) and the viewer's browser therefore render DIFFERENT text for
// the same value — a React #418 hydration mismatch on every render pass. The
// dynamic-route instance registry (scripts/cdp-console-audit.mjs, v0.67.73) caught
// this live on 3/3 lead detail pages. Every render-time date/number/currency in
// server-rendered components MUST go through these helpers (or take an explicit
// locale+timeZone inline). tests/hydration-determinism.test.mts enforces this with
// a shrinking ratchet.
//
// DISPLAY_TZ is pinned to the brokerage home timezone (Michigan). Per-tenant /
// per-viewer timezone display is an owner-decision TODO; until then every viewer
// sees the same, honest, broker-office-local time — and hydration always matches.

export const DISPLAY_LOCALE = 'en-US';
export const DISPLAY_TZ = 'America/Detroit';

/**
 * TOTAL-FUNCTION RULE (v0.67.88): display helpers must never throw. `new Date(bad)`
 * followed by toLocale*() raises RangeError('Invalid time value') — which in a
 * server component takes down the WHOLE page subtree (observed live: the interact
 * audit caught an RSC render error on /dashboard/tasks whose only throw-capable
 * code was a date helper). A malformed row must render '--', not crash the page.
 * Returns null for anything without a valid time value.
 */
function validDate(value: string | number | Date): Date | null {
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date only, pinned locale+tz: '12/2/2026'; invalid input renders '--' */
export function fmtDate(value: string | number | Date): string {
  const d = validDate(value);
  return d ? d.toLocaleDateString(DISPLAY_LOCALE, { timeZone: DISPLAY_TZ }) : '--';
}

/** Date + time, pinned locale+tz: '12/2/2026, 3:04 PM'; invalid input renders '--' */
export function fmtDateTime(value: string | number | Date): string {
  const d = validDate(value);
  return d
    ? d.toLocaleString(DISPLAY_LOCALE, {
        timeZone: DISPLAY_TZ,
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : '--';
}

/** Time only, pinned locale+tz: '3:04 PM'; invalid input renders '--' */
export function fmtTime(value: string | number | Date): string {
  const d = validDate(value);
  return d
    ? d.toLocaleTimeString(DISPLAY_LOCALE, {
        timeZone: DISPLAY_TZ,
        hour: '2-digit',
        minute: '2-digit',
      })
    : '--';
}

/** Plain number grouping: '1,234,567'; non-finite input renders '--' */
export function fmtNum(value: number): string {
  const n = Number(value);
  return Number.isFinite(n) ? n.toLocaleString(DISPLAY_LOCALE) : '--';
}

/** USD currency: '$1,234' (no cents); non-finite input renders '--' */
export function fmtMoney(value: number): string {
  const n = Number(value);
  return Number.isFinite(n) ? '$' + Math.round(n).toLocaleString(DISPLAY_LOCALE) : '--';
}
