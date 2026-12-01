/*************************************************
 * Commission math (src/lib/commission.ts)
 *
 * Drives the listings money strip ("Est. commission"). Pins bps
 * clamping, sold-over-list price preference, and per-listing
 * overrides so a refactor cannot silently move money figures.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  clampCommissionBps,
  listingPriceBasis,
  commissionForListing,
  buyerConcessionForListing,
  DEFAULT_COMMISSION_BPS,
} from '../src/lib/commission.ts';

test('clampCommissionBps defaults, rounds, and clamps to [0, 1000]', () => {
  assert.equal(DEFAULT_COMMISSION_BPS, 300);
  assert.equal(clampCommissionBps(undefined), 300);
  assert.equal(clampCommissionBps('not-a-number'), 300);
  assert.equal(clampCommissionBps(250), 250);
  assert.equal(clampCommissionBps('250'), 250);
  assert.equal(clampCommissionBps(299.6), 300);
  assert.equal(clampCommissionBps(1500), 1000);
  assert.equal(clampCommissionBps(-25), 0);
  assert.equal(clampCommissionBps(undefined, 150), 150);
});

test('listingPriceBasis prefers sold price, falls back to list price', () => {
  assert.equal(listingPriceBasis({ soldPrice: 400000, listPrice: 425000 }), 400000);
  assert.equal(listingPriceBasis({ soldPrice: null, listPrice: 425000 }), 425000);
  assert.equal(listingPriceBasis({}), 0);
});

test('commissionForListing applies 3% default and per-listing overrides', () => {
  assert.equal(commissionForListing({ listPrice: 425000 }), 12750);
  assert.equal(commissionForListing({ soldPrice: 400000, listPrice: 425000 }), 12000);
  assert.equal(commissionForListing({ listPrice: 425000, commissionBps: 250 }), 10625);
  assert.equal(commissionForListing({ listPrice: 425000, commissionBps: null }), 12750);
  assert.equal(commissionForListing({}), 0);
});

test('buyerConcessionForListing defaults to zero and honors bps', () => {
  assert.equal(buyerConcessionForListing({ listPrice: 425000 }), 0);
  assert.equal(buyerConcessionForListing({ listPrice: 425000, buyerConcessionBps: 100 }), 4250);
  assert.equal(buyerConcessionForListing({ listPrice: 425000, buyerConcessionBps: null }), 0);
});
