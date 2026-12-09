/*************************************************
 * Feature Parity / Competitive-Mode system (v0.1)
 *
 * WHY: the owner directive is "parity by default, enhanced behind a switch." These
 * tests pin that contract so it cannot silently regress:
 *   1. DEFAULT is `parity` (disarmed-by-default, like isBillingCheckoutArmed) — a
 *      fresh deploy shows competitor-parity, not the enhanced reveal,
 *   2. `baseline` features are ALWAYS visible (that is the parity promise),
 *   3. `enhanced` features are hidden in `parity` and only appear when the switch
 *      is flipped to `enhanced`,
 *   4. every `enhanced` entry carries a rationale for WHY it exceeds the baseline
 *      (so the classification is principled, not arbitrary),
 *   5. the registry actually contains BOTH tiers (guards against a registry that
 *      collapses to one tier and silently reveals/omits everything).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FEATURE_REGISTRY,
  resolveUiFeatureMode,
  isFeatureVisible,
  getVisibleFeatures,
  getEnhancedFeatures,
} from '../src/lib/featureParity.ts';

test('default mode is parity (disarmed by default)', () => {
  assert.equal(resolveUiFeatureMode({}), 'parity');
  assert.equal(resolveUiFeatureMode({ UI_FEATURE_MODE: '' }), 'parity');
  assert.equal(resolveUiFeatureMode({ UI_FEATURE_MODE: 'PARITY' }), 'parity');
  assert.equal(resolveUiFeatureMode({ UI_FEATURE_MODE: 'enhanced' }), 'enhanced');
  assert.equal(resolveUiFeatureMode({ UI_FEATURE_MODE: 'Enhanced' }), 'enhanced');
});

test('registry contains both tiers', () => {
  const baseline = FEATURE_REGISTRY.filter((f) => f.tier === 'baseline');
  const enhanced = FEATURE_REGISTRY.filter((f) => f.tier === 'enhanced');
  assert.ok(baseline.length > 0, 'must have baseline (parity) features');
  assert.ok(enhanced.length > 0, 'must have enhanced (behind-the-switch) features');
});

test('baseline features are always visible (parity contract)', () => {
  for (const f of FEATURE_REGISTRY.filter((x) => x.tier === 'baseline')) {
    assert.equal(isFeatureVisible(f, 'parity'), true, `${f.label} must be visible in parity mode`);
    assert.equal(
      isFeatureVisible(f, 'enhanced'),
      true,
      `${f.label} must be visible in enhanced mode`,
    );
  }
});

test('enhanced features are hidden in parity, revealed in enhanced', () => {
  for (const f of getEnhancedFeatures()) {
    assert.equal(isFeatureVisible(f, 'parity'), false, `${f.label} must be HIDDEN in parity mode`);
    assert.equal(
      isFeatureVisible(f, 'enhanced'),
      true,
      `${f.label} must appear when the switch is on`,
    );
  }
});

test('every enhanced feature states why it exceeds the baseline', () => {
  for (const f of getEnhancedFeatures()) {
    assert.ok(
      f.rationale && f.rationale.length > 10,
      `${f.label} needs a rationale for being enhanced`,
    );
  }
});

test('parity mode shows only the baseline subset', () => {
  const parityVisible = getVisibleFeatures('parity');
  assert.ok(
    parityVisible.every((f) => f.tier === 'baseline'),
    'parity mode must not leak enhanced features',
  );
  assert.equal(parityVisible.length, FEATURE_REGISTRY.filter((f) => f.tier === 'baseline').length);
  // enhanced mode is a strict superset of parity mode
  assert.ok(
    getVisibleFeatures('enhanced').length > parityVisible.length,
    'enhanced mode must reveal more than parity',
  );
});

// Bridge pin (2026-12-09): the doctrine shipped twice under different env names
// (this module's UI_FEATURE_MODE vs ui-mode.ts's UI_MODE=innovation). This pins
// that EITHER name reveals the enhanced tier - flipping the wrong one must never
// silently do nothing.
test('UI_MODE=innovation (ui-mode.ts name) also resolves to enhanced', () => {
  assert.equal(resolveUiFeatureMode({ UI_MODE: 'innovation' }), 'enhanced');
  assert.equal(resolveUiFeatureMode({ UI_MODE: 'parity' }), 'parity');
  assert.equal(resolveUiFeatureMode({}), 'parity'); // fail-closed default
  // canonical name still wins when both are set
  assert.equal(
    resolveUiFeatureMode({ UI_MODE: 'innovation', UI_FEATURE_MODE: 'parity' }),
    'parity',
  );
});
