import test from 'node:test';
import assert from 'node:assert';
import { calculateBusinessTruth } from '../src/lib/universal/market-oracle.ts';

// Rebuild of the lost tests/unit/market-report class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). The Market Oracle is a PURE deterministic function — so
// unlike the source-scan rebuilds, these are real behavioral tests. The
// engine's promise ("eliminates AI hallucinations in business growth") is
// only true if the math is deterministic, clamped, and total (no NaN).

const baseInputs = {
  businessName: 'Fixture Co',
  sectorId: 'real-estate',
  monthlyAdSpend: 1000,
  averageDealValue: 5000,
  historicalCloseRate: 0.2,
  targetMonthlyRevenue: 50000,
  currentMonthlyRevenue: 10000,
  timeframeMonths: 6,
  activeLaborCapacityUnits: 2,
  maxDealsPerUnitMonthly: 5,
};

test('deterministic: same inputs always produce the same verdict', () => {
  const a = calculateBusinessTruth({ ...baseInputs });
  const b = calculateBusinessTruth({ ...baseInputs });
  assert.deepStrictEqual(a, b);
});

test('required-lead math is exact and sane', () => {
  const v = calculateBusinessTruth({ ...baseInputs });
  // 50k target / 5k avg = 10 deals; at 20% close = 50 leads.
  assert.strictEqual(v.requiredMonthlyDeals, 10);
  assert.strictEqual(v.requiredMonthlyLeadVolume, 50);
});

test('inputs are clamped — zero/negative values can never divide by zero or NaN', () => {
  const v = calculateBusinessTruth({
    ...baseInputs,
    averageDealValue: 0,
    historicalCloseRate: 0,
    targetMonthlyRevenue: -100,
    currentMonthlyRevenue: 0,
    timeframeMonths: 0,
    activeLaborCapacityUnits: 0,
    maxDealsPerUnitMonthly: 0,
  });
  for (const [key, val] of Object.entries(v)) {
    if (typeof val === 'number') assert.ok(Number.isFinite(val), `${key} is ${val}`);
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') {
          assert.ok(item.length > 0, `empty string in ${key}`);
        } else if (item && typeof item === 'object') {
          // roadmap entries are PacedMilestone objects — every number stays finite.
          for (const [ik, iv] of Object.entries(item)) {
            if (typeof iv === 'number') assert.ok(Number.isFinite(iv), `${key}.${ik} is ${iv}`);
          }
        }
      }
    }
  }
});

test('capacity viability is computed and bottlenecks are named', () => {
  // 2 units × 5 deals = 10 max fulfillable vs 10 required → exactly viable.
  const viable = calculateBusinessTruth({ ...baseInputs });
  assert.strictEqual(viable.isViableWithCurrentCapacity, true);
  // Halve capacity → not viable, and a bottleneck must be named (no silent math).
  const strained = calculateBusinessTruth({ ...baseInputs, maxDealsPerUnitMonthly: 2 });
  assert.strictEqual(strained.isViableWithCurrentCapacity, false);
  assert.ok(strained.bottlenecksIdentified.length > 0, 'non-viable plans must name their bottleneck');
});

test('oracle telemetry feeds the ad-spend recommendation (CAC benchmark respected)', () => {
  const withOracle = calculateBusinessTruth({ ...baseInputs }, { marketCACBenchmark: 100 });
  // 10 deals × 100 CAC = 1000.
  assert.strictEqual(withOracle.recommendedMonthlyAdSpend, 1000);
});
