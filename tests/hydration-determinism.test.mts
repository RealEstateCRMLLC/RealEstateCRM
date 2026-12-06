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

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const BARE = /toLocale(String|DateString|TimeString)\(\s*\)/g;

// Known legacy violations (fixed-file LeadDetailLayoutClient is intentionally
// ABSENT — it is clean). API/cron/lib entries are not hydration surfaces but are
// still timezone-fragile output; they ride the same ratchet.
const ALLOWED = [
  'src/app/(websites)/[domain]/blog/page.tsx',
  'src/app/(websites)/[domain]/page.tsx',
  'src/app/api/cron/mls-scrub/route.ts',
  'src/app/api/property-data/route.ts',
  'src/app/dashboard/approvals/page.tsx',
  'src/app/dashboard/audit/page.tsx',
  'src/app/dashboard/contracts/page.tsx',
  'src/app/dashboard/deals/page.tsx',
  'src/app/dashboard/inbox/page.tsx',
  'src/app/dashboard/listings/page.tsx',
  'src/app/dashboard/marketing-studio/page.tsx',
  'src/app/dashboard/reporting/page.tsx',
  'src/app/dashboard/social/page.tsx',
  'src/app/dashboard/sync-queue/page.tsx',
  'src/app/dashboard/tasks/page.tsx',
  'src/app/dashboard/vault/page.tsx',
  'src/app/sign/[token]/SignClient.tsx',
  'src/components/MyPlusLeadsSettingsForm.tsx',
  'src/components/SearchAlertsWidget.tsx',
  'src/components/WorkflowSessionsPanel.tsx',
  'src/components/calculators/InvestmentCalculators.tsx',
  'src/components/idx/IDXSearchWidget.tsx',
  'src/components/portal/PortalListings.tsx',
  'src/components/websites/AnalyticsTab.tsx',
  'src/lib/actions/showing.ts',
  'src/lib/calculators.ts',
  'src/lib/universal/market-oracle.ts',
];

function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function bareCallsIn(file: string): number {
  const src = stripComments(fs.readFileSync(file, 'utf8'));
  return (src.match(BARE) || []).length;
}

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
  assert.deepEqual(offenders, [], `Bare toLocale*() found outside the allowlist — use src/lib/format-display.ts helpers:\n${offenders.join('\n')}`);
});

test('ratchet allowlist only shrinks and stays current', () => {
  assert.ok(
    ALLOWED.length <= 27,
    `Allowlist grew past its ceiling of 27 (was 27 at v0.67.73). Migrate files to fmt* helpers instead of adding entries.`,
  );
  // Every allowlisted entry must still exist and still violate — a stale entry
  // (fixed or deleted file) must be removed so the ratchet reflects reality.
  for (const rel of ALLOWED) {
    const full = path.join(repoRoot, rel);
    if (!fs.existsSync(full)) {
      assert.fail(`Stale allowlist entry (file missing): ${rel} — remove it from tests/hydration-determinism.test.mts`);
    }
    if (bareCallsIn(full) === 0) {
      assert.fail(`Allowlist entry is now clean: ${rel} — remove it from tests/hydration-determinism.test.mts`);
    }
  }
});

test('format-display helpers exist and pin locale + timezone', () => {
  const src = fs.readFileSync(path.join(repoRoot, 'src/lib/format-display.ts'), 'utf8');
  assert.ok(src.includes(`DISPLAY_LOCALE = 'en-US'`), 'DISPLAY_LOCALE pinned to en-US');
  assert.ok(src.includes(`DISPLAY_TZ = 'America/Detroit'`), 'DISPLAY_TZ pinned');
  for (const fn of ['fmtDate', 'fmtDateTime', 'fmtNum', 'fmtMoney']) {
    assert.ok(src.includes(`function ${fn}(`), `${fn} exported`);
  }
});
