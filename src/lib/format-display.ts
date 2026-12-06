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

/** Date only, pinned locale+tz: '12/2/2026' */
export function fmtDate(value: string | number | Date): string {
  return new Date(value).toLocaleDateString(DISPLAY_LOCALE, { timeZone: DISPLAY_TZ });
}

/** Date + time, pinned locale+tz: '12/2/2026, 3:04 PM' */
export function fmtDateTime(value: string | number | Date): string {
  return new Date(value).toLocaleString(DISPLAY_LOCALE, {
    timeZone: DISPLAY_TZ,
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Time only, pinned locale+tz, 24h-style 2-digit pairs: '3:04 PM' */
export function fmtTime(value: string | number | Date): string {
  return new Date(value).toLocaleTimeString(DISPLAY_LOCALE, {
    timeZone: DISPLAY_TZ,
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Plain number grouping: '1,234,567' */
export function fmtNum(value: number): string {
  return Number(value).toLocaleString(DISPLAY_LOCALE);
}

/** USD currency: '$1,234' (no cents — matches the CRM's historical display) */
export function fmtMoney(value: number): string {
  return '$' + Math.round(Number(value)).toLocaleString(DISPLAY_LOCALE);
}
