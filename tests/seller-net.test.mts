import test from 'node:test';
import assert from 'node:assert';
import { monthlyPI, analyzeSeller, sellerPriceForNet } from '../src/lib/calculators.ts';

// Rebuild of the lost tests/unit/seller-net class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). The seller net sheet is math an agent plays against a
// client's real money — it must be exact, clamped, and self-consistent
// (the solve-for-price solvers invert the same math).

const baseSeller = {
  marketValue: 300000,
  mortgageBalance: 200000,
  commissionPct: 6,
  closingCostPct: 2,
  repairs: 5000,
  concessions: 0,
  originalPrice: 250000,
  yearsOwned: 5,
};

test('seller net math is exact on a known case', () => {
  const r = analyzeSeller({ ...baseSeller });
  assert.strictEqual(r.commission, 18000); // 6% of 300k
  assert.strictEqual(r.closingCosts, 6000); // 2% of 300k
  assert.strictEqual(r.totalSellingCosts, 29000); // 18k + 6k + 5k + 0
  assert.strictEqual(r.netProceeds, 71000); // 300k - 200k - 29k
  assert.strictEqual(r.equityGross, 100000);
});

test('verdict tiers name the situation honestly', () => {
  // Underwater: costs + mortgage exceed value.
  const risky = analyzeSeller({ ...baseSeller, marketValue: 150000, mortgageBalance: 200000 });
  assert.strictEqual(risky.verdict, 'risky');
  assert.ok(risky.verdictReason.length > 0);
  // Lean costs and strong retention → strong.
  const strong = analyzeSeller({ ...baseSeller, commissionPct: 3, closingCostPct: 1, repairs: 0 });
  assert.strictEqual(strong.verdict, 'strong');
  // Heavy costs → fair.
  const fair = analyzeSeller({ ...baseSeller, commissionPct: 8, closingCostPct: 5, repairs: 20000, concessions: 20000 });
  assert.strictEqual(fair.verdict, 'fair');
});

test('degenerate inputs clamp — never NaN or negative-value blowups', () => {
  const r = analyzeSeller({ marketValue: -100, mortgageBalance: -50, commissionPct: -2, closingCostPct: -2, repairs: -1000, concessions: -1000 } as any);
  for (const [k, v] of Object.entries(r)) {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), `${k} is ${v}`);
    if (typeof v === 'string') assert.ok(v.length > 0, `${k} is empty`);
  }
});

test('sellerPriceForNet is a true inverse of the net math', () => {
  // Solve for the price that nets exactly 75k, then feed it back through
  // analyzeSeller — the net must land on the target (closed form, no iteration).
  const solved = sellerPriceForNet({ ...baseSeller }, 75000);
  assert.ok(typeof solved === 'number' && solved > 0, 'solver must return a positive price');
  const r = analyzeSeller({ ...baseSeller, marketValue: solved as number });
  assert.ok(Math.abs(r.netProceeds - 75000) < 1, `inverse drift: net ${r.netProceeds} vs target 75000`);
});

test('monthlyPI matches standard amortization', () => {
  // 200k @ 6% over 30 years = 1199.10/mo.
  const p = monthlyPI(200000, 6, 30);
  assert.ok(p > 1199 && p < 1200, `expected ~1199.10, got ${p}`);
});
