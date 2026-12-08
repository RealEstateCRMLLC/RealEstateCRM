// Hydration-determinism ratchet (2026-12-02) — reinstated after the suite-loss rebuild.
//
// Source-scanning regression test. Bare toLocaleString()/toLocaleDateString()/
// toLocaleTimeString() calls (no arguments) format with the runtime's default
// locale AND timezone. The server (Node in the deploy container) and the viewer's
// browser therefore render different text for the same value -> React #418
// hydration mismatch. The dynamic-route instance registry caught this live on 3/3
// lead detail pages (v0.67.73); LeadDetailLayoutClient was migrated to the
// deterministic helpers in src/lib/format-display.ts.
//
// RATCHET RULE: the allowlist below may only SHRINK. Removing a file from it (after
// migrating that file to fmtDate/fmtDateTime/fmtNum/fmtMoney) is the intended
// progress path; adding entries fails the ceiling assertion so new nondeterministic
// formatting cannot slip in. Comments are stripped before scanning, so explanatory
// mentions of the forbidden pattern do not count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// Total-function contract tests import the helpers live (v0.67.88). Relative +
// .ts extension per the node --test module-resolution constraint (see v0.67.78).
import { fmtDate, fmtDateTime, fmtTime, fmtNum, fmtMoney } from '../src/lib/format-display.ts';

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const BARE = /toLocale(String|DateString|TimeString)\(\s*\)/g;

// Known legacy violations (fixed-file LeadDetailLayoutClient is intentionally
// ABSENT — it is clean). API/cron/lib entries are not hydration surfaces but are
// still timezone-fragile output; they ride the same ratchet.
const ALLOWED: string[] = [
];

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function bareCallsIn(file: string): number {
  const src = stripComments(fs.readFileSync(file, 'utf8'));
  return (src.match(BARE) || []).length;
}

test('format-display helpers are TOTAL (never throw on bad input)', () => {
  // Regression pin for the /dashboard/tasks RSC render error (HANDOFF v0.67.88):
  // new Date(bad).toLocale*() throws RangeError and takes down a server-rendered
  // subtree. A malformed value must render '--', never crash the page.
  assert.equal(fmtDate('not-a-date'), '--');
  assert.equal(fmtDate(Number.NaN), '--');
  assert.equal(fmtDateTime('2026-13-45T99:99'), '--');
  assert.equal(fmtTime(new Date('nope')), '--');
  assert.equal(fmtNum(Number.NaN), '--');
  assert.equal(fmtMoney(Number.POSITIVE_INFINITY), '--');
  // ...and valid input still formats deterministically (pinned en-US / Detroit).
  assert.equal(fmtDate(new Date('2026-12-02T17:04:00Z')), '12/2/2026');
});

test('no inline async arrows as <form action> in server components (RSC serialization guard)', () => {
  // Regression pin for digest 1789005304 (HANDOFF v0.67.89): an inline `action={async (formData) => ...}`
  // in a SERVER component is not compiled into a server-action reference — the RSC serializer dies at
  // the client boundary ("Functions cannot be passed directly to Client Components") and the page
  // throws a production-redacted RSC render error on EVERY render. Pass a module-level 'use server'
  // function instead. Client components are exempt: their props never cross the RSC boundary.
  const offenders: string[] = [];
  const walk = (dir: string) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith('.tsx')) {
        const src = fs.readFileSync(full, 'utf8');
        // Real directive semantics: 'use client' may follow leading comments/blank
        // lines. Strip them DETERMINISTICALLY (the regex version left leading newlines,
        // so the directive never matched at position 0 and EmailForm false-positived
        // twice — lesson: hand-rolled regex comment-stripping is a trap).
        let head = src;
        for (;;) {
          const t = head.replace(/^\s+/, '');
          if (t.startsWith('//')) { head = t.slice(t.indexOf('\n') + 1); continue; }
          if (t.startsWith('/*')) { const end = t.indexOf('*/'); head = end === -1 ? '' : t.slice(end + 2); continue; }
          head = t;
          break;
        }
        if (/^['"]use client['"]/.test(head)) continue; // client components may close over state
        const m = src.match(/action=\{async/g);
        if (m) offenders.push(`${full} (${m.length})`);
      }
    }
  };
  walk(path.join(repoRoot, 'src'));
  assert.deepEqual(offenders, [], `inline form-action arrows in server components: ${offenders.join(', ')}`);
});

test('no NEW bare toLocale*() calls outside the ratchet allowlist', () => {
  const offenders = [];
  const allowed = new Set(ALLOWED.map((p) => path.join(repoRoot, p)));
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (e.name === '_archive' || e.name === 'node_modules') continue;
        walk(path.join(dir, e.name));
      } else if (/\.(ts|tsx)$/.test(e.name)) {
        const full = path.join(dir, e.name);
        // format-display.ts is the fix itself; its doc comment names the pattern.
        if (full.endsWith('format-display.ts')) continue;
        if (allowed.has(full)) continue;
        const n = bareCallsIn(full);
        if (n > 0) offenders.push(`${path.relative(repoRoot, full)} (${n})`);
      }
    }
  })(path.join(repoRoot, 'src'));
  assert.deepEqual(
    offenders,
    [],
    `Bare toLocale*() found outside the allowlist — use src/lib/format-display.ts helpers:\n${offenders.join('\n')}`,
  );
});

test('ratchet allowlist only shrinks and stays current', () => {
  assert.ok(
    ALLOWED.length <= 0,
    `Allowlist grew past its ceiling of 0 — the legacy debt list is RETIRED (27 at v0.67.73 -> 0 at v0.67.78). Any bare toLocale*() anywhere in src/ is a violation; use the src/lib/format-display.ts helpers.`,
  );
  // Every allowlisted entry must still exist and still violate — a stale entry
  // (fixed or deleted file) must be removed so the ratchet reflects reality.
  for (const rel of ALLOWED) {
    const full = path.join(repoRoot, rel);
    if (!fs.existsSync(full)) {
      assert.fail(
        `Stale allowlist entry (file missing): ${rel} — remove it from tests/hydration-determinism.test.mts`,
      );
    }
    if (bareCallsIn(full) === 0) {
      assert.fail(
        `Allowlist entry is now clean: ${rel} — remove it from tests/hydration-determinism.test.mts`,
      );
    }
  }
});

test('format-display helpers exist and pin locale + timezone', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'src/lib/format-display.ts'), 'utf8');
  assert.ok(src.includes(`DISPLAY_LOCALE = 'en-US'`), 'DISPLAY_LOCALE pinned to en-US');
  assert.ok(src.includes(`DISPLAY_TZ = 'America/Detroit'`), 'DISPLAY_TZ pinned');
  for (const fn of ['fmtDate', 'fmtDateTime', 'fmtTime', 'fmtNum', 'fmtMoney']) {
    assert.ok(src.includes(`function ${fn}(`), `${fn} exported`);
  }
});
