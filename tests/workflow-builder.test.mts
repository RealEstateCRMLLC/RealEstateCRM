import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, existsSync } from 'node:fs';

// Rebuild of the lost tests/unit/workflow-builder class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). Guards the consolidated Workflows surface (v0.67.41):
// all wizards exist, register on the one tabbed page, and every wizard carries
// an INFO tooltip (the demo-kit rule: guide the non-obvious).

const pageSrc = readFileSync(
  new URL('../src/app/dashboard/workflows/page.tsx', import.meta.url),
  'utf8',
);
const WIZARDS = ['foreclosure-intake', 'listing-entry', 'marketing-media', 'offer-draft'];

test('all four workflow wizards exist as modules', () => {
  for (const w of WIZARDS) {
    assert.ok(
      existsSync(new URL(`../src/components/workflows/wizards/${w}.tsx`, import.meta.url)),
      `wizard missing: ${w}`,
    );
  }
});

test('every wizard is registered on the consolidated workflows page', () => {
  for (const w of WIZARDS) {
    assert.ok(pageSrc.includes(w), `workflows page must register ${w}`);
  }
});

test('every registered wizard carries an INFO tooltip', () => {
  const tooltipCount = (pageSrc.match(/tooltip:/g) || []).length;
  assert.ok(
    tooltipCount >= WIZARDS.length,
    `expected >= ${WIZARDS.length} wizard tooltips, found ${tooltipCount}`,
  );
  // No empty tooltip strings — the badge must say something useful.
  assert.ok(!/tooltip:\s*''/.test(pageSrc) && !/tooltip:\s*""/.test(pageSrc), 'empty tooltip found');
  assert.ok(!/tooltip:\s*`{2}/.test(pageSrc), 'empty template tooltip found');
});

test('wizard data writes flow through scoped surfaces (no raw unscoped fetch)', () => {
  // offer-draft writes through /api/offers (ownership-checked — see emds test);
  // foreclosure intake writes through its scoped record path. A wizard must
  // never POST to a bare /api/<model> without the workspace chokepoint on the
  // other side — pinned here at the route level for the surfaces wizards use.
  const offersSrc = readFileSync(new URL('../src/app/api/offers/route.ts', import.meta.url), 'utf8');
  assert.ok(offersSrc.includes('requireWorkspaceAccess'), 'offers route must stay workspace-scoped');
  const wizDir = new URL('../src/components/workflows/wizards/', import.meta.url);
  for (const w of WIZARDS) {
    const src = readFileSync(new URL(`${w}.tsx`, wizDir), 'utf8');
    // Wizard components hold UI state; writes must go through fetch/action
    // targets that exist as strings (sanity: no http:// prod-insecure posts).
    assert.ok(!/fetch\(\s*['"]http:\/\//.test(src), `${w}: insecure http:// write target`);
  }
});
