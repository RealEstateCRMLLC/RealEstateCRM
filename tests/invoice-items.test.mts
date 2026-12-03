import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { isBillingCheckoutArmed, buildCustomBillingQuote } from '../src/lib/billing/checkout.ts';

// Rebuild of the lost tests/unit/invoice-items class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). Billing is DISARMED by design (owner pricing pending) —
// these pin the disarm contract and the pure line-item quote math. The
// promise in checkout.ts: zero hardcoded unapproved retail SKU prices.

const routeSrc = readFileSync(
  new URL('../src/app/api/billing/checkout/route.ts', import.meta.url),
  'utf8',
);

test('checkout is disarmed unless explicitly armed by env', () => {
  assert.strictEqual(isBillingCheckoutArmed({}), false);
  assert.strictEqual(isBillingCheckoutArmed({ BILLING_CHECKOUT_ENABLED: 'false' }), false);
  assert.strictEqual(isBillingCheckoutArmed({ BILLING_CHECKOUT_ENABLED: 'TRUE' }), true);
});

test('disarmed POST refuses and points callers to lead capture', () => {
  assert.ok(/isBillingCheckoutArmed/.test(routeSrc), 'route must gate on the arm switch');
  assert.ok(/403/.test(routeSrc), 'disarmed writes must 403');
  assert.ok(
    routeSrc.includes('/api/leads/external'),
    'the refusal must route demand to the lead funnel (never a dead end)',
  );
});

test('armed-without-SKUs never invents a price', () => {
  assert.ok(
    /No owner-approved self-serve SKUs/.test(routeSrc),
    'armed but unconfigured must say so — no fabricated SKUs',
  );
});

test('quote builder validates inputs (no NaN/negative/unknown intervals)', () => {
  assert.strictEqual(buildCustomBillingQuote({ summaryTitle: '', items: [{ id: 'a', amountUsd: 1, interval: 'one_time' }] } as any).ok, false);
  assert.strictEqual(buildCustomBillingQuote({ summaryTitle: 'x', items: [] } as any).ok, false);
  const bad = buildCustomBillingQuote({ summaryTitle: 'x', items: [{ id: 'a', amountUsd: -5, interval: 'one_time' }] } as any);
  assert.strictEqual(bad.ok, false);
  const badInterval = buildCustomBillingQuote({ summaryTitle: 'x', items: [{ id: 'a', amountUsd: 5, interval: 'year' }] } as any);
  assert.strictEqual(badInterval.ok, false);
});

test('quote totals are exact interval sums and items pass through unchanged', () => {
  const items = [
    { id: 'setup', amountUsd: 500, interval: 'one_time' },
    { id: 'monthly', amountUsd: 500, interval: 'month' },
    { id: 'extra', amountUsd: 150, interval: 'one_time' },
  ];
  const res = buildCustomBillingQuote({ kind: 'pilot', summaryTitle: 'Pilot', items } as any);
  assert.strictEqual(res.ok, true);
  if (res.ok) {
    assert.strictEqual(res.quote.oneTimeTotalUsd, 650);
    assert.strictEqual(res.quote.monthlyTotalUsd, 500);
    assert.deepStrictEqual(res.quote.items, items, 'the builder must not invent or mutate line items');
    assert.strictEqual(res.quote.payee, 'United Beats LLC');
  }
});
