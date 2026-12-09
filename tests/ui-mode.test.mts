import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getUiMode, isParityMode, isFeatureVisible } from '../src/lib/ui-mode.ts';

/**
 * UI Parity Doctrine mechanism tests (docs/UI_PARITY.md).
 *
 * These pin the "flip a switch" contract: parity is the default (honest default), innovation
 * is revealed only by explicit configuration, and a broken/typo'd config fails closed toward
 * parity — never silently exposing the innovation layer.
 */

function withEnv(overrides: Record<string, string | undefined>, fn: () => void): void {
  const env = process.env as Record<string, string | undefined>;
  const saved: Record<string, string | undefined> = {};
  for (const key of ['UI_MODE', 'UI_FEATURES'] as const) {
    saved[key] = env[key];
    delete env[key];
  }
  Object.assign(env, overrides);
  try {
    fn();
  } finally {
    for (const key of ['UI_MODE', 'UI_FEATURES'] as const) {
      if (saved[key] === undefined) delete env[key];
      else env[key] = saved[key];
    }
  }
}

test('default mode is parity (the honest default)', () => {
  withEnv({}, () => {
    assert.equal(getUiMode(), 'parity');
    assert.equal(isParityMode(), true);
    // A capability NOT explicitly revealed is hidden by default.
    assert.equal(isFeatureVisible('smart-plans'), false);
  });
});

test('UI_MODE=innovation reveals the innovation layer globally', () => {
  withEnv({ UI_MODE: 'innovation' }, () => {
    assert.equal(getUiMode(), 'innovation');
    assert.equal(isParityMode(), false);
    assert.equal(isFeatureVisible('anything-at-all'), true);
  });
});

test('an unknown UI_MODE value fails closed toward parity', () => {
  withEnv({ UI_MODE: 'innovaton' }, () => { // typo on purpose
    assert.equal(getUiMode(), 'parity');
    assert.equal(isFeatureVisible('smart-plans'), false);
  });
});

test('UI_FEATURES reveals specific capabilities inside parity mode', () => {
  withEnv({ UI_FEATURES: 'Smart-Plans, negotiation-playbook' }, () => {
    assert.equal(isParityMode(), true);
    assert.equal(isFeatureVisible('smart-plans'), true);
    assert.equal(isFeatureVisible('negotiation-playbook'), true);
    // Everything else stays hidden — the switch is per-capability.
    assert.equal(isFeatureVisible('smart-prompts'), false);
    // Id matching is case-insensitive and whitespace-tolerant.
    assert.equal(isFeatureVisible('  SMART-PLANS  '), true);
  });
});
