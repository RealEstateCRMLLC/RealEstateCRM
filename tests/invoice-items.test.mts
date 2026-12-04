import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { isBillingCheckoutArmed, buildCustomBillingQuote } from '../src/lib/billing/checkout.ts';

// Rebuild of the lost tests/unit/invoice-items class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). Billing is DISARMED by design (owner pricing pending) —
// these pin the disarm contract and the pure line-item quote math. The
// promise in checkout.ts: zero hardcoded unapproved retail SKU prices.

const routeSrc: string = readFileSync(
  new URL('../src/app/api/billing/checkout/route.ts', import.meta.url),
  'utf8',
);

test('checkout is disarmed unless explicitly armed by env', () => {
  assert.ok(!isBillingCheckoutArmed({}));
  assert.ok(!isBillingCheckoutArmed({ BILLING_CHECKOUT_ENABLED: 'false' }));
  assert.ok(isBillingCheckoutArmed({ BILLING_CHECKOUT_ENABLED: 'TRUE' }));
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
  assert.ok(!buildCustomBillingQuote({ summaryTitle: '', items: [{ id: 'a', amountUsd: 1, interval: 'one_time' }] } as unknown as Parameters<typeof buildCustomBillingQuote>[0]).ok);
  assert.ok(!buildCustomBillingQuote({ summaryTitle: 'x', items: [] } as unknown as Parameters<typeof buildCustomBillingQuote>[0]).ok);
  const bad = buildCustomBillingQuote({ summaryTitle: 'x', items: [{ id: 'a', amountUsd: -5, interval: 'one_time' }] } as unknown as Parameters<typeof buildCustomBillingQuote>[0]);
  assert.ok(!bad.ok);
  const badInterval = buildCustomBillingQuote({ summaryTitle: 'x', items: [{ id: 'a', amountUsd: 5, interval: 'year' }] } as unknown as Parameters<typeof buildCustomBillingQuote>[0]);
  assert.ok(!badInterval.ok);
});

test('quote totals are exact interval sums and items pass through unchanged', () => {
  const items = [
    { id: 'setup', amountUsd: 500, interval: 'one_time' },
    { id: 'monthly', amountUsd: 500, interval: 'month' },
    { id: 'extra', amountUsd: 150, interval: 'one_time' },
  ];
  const res = buildCustomBillingQuote({ kind: 'pilot', summaryTitle: 'Pilot', items } as unknown as Parameters<typeof buildCustomBillingQuote>[0]);
  assert.strictEqual(res.ok, true);
  if (res.ok) {
    assert.strictEqual(res.quote.oneTimeTotalUsd, 650);
    assert.strictEqual(res.quote.monthlyTotalUsd, 500);
    assert.deepStrictEqual(res.quote.items, items, 'the builder must not invent or mutate line items');
    assert.strictEqual(res.quote.payee, 'United Beats LLC');
  }
});
