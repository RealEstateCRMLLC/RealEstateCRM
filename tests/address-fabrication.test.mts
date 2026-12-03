import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/address-fabrication class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). The rule it guarded: data the system cannot verify
// must never be invented. Geocoding returns null on failure (no fabricated
// coordinates), and demo data must be explicitly labeled as demo.

const geoSrc = readFileSync(new URL('../src/lib/geocode.ts', import.meta.url), 'utf8');
const seedSrc = readFileSync(new URL('../deploy/seed-demo.mjs', import.meta.url), 'utf8');

test('geocoding fails to null — never fabricated coordinates', () => {
  assert.ok(
    /Promise<GeoResult\s*\|\s*null>/.test(geoSrc),
    'geocodeAddress must return null on failure, not a guessed result',
  );
  assert.ok(
    (geoSrc.match(/return null;/g) || []).length >= 2,
    'failure paths must return null (empty input AND provider failure)',
  );
  // Failure is logged, not swallowed silently.
  assert.ok(/console\.warn\('\[geocode\]/.test(geoSrc), 'geocode failures must warn');
});

test('empty input is rejected before any network call', () => {
  assert.ok(
    /if\s*\(!q\)\s*return null;/.test(geoSrc),
    'blank addresses must short-circuit to null',
  );
});

test('demo data is explicitly labeled (never passes as real)', () => {
  assert.ok(
    /DEMO_KIT_SEED/.test(seedSrc),
    'seed script must label every row it creates',
  );
  assert.ok(
    /example\.com/.test(seedSrc) && /555-01/.test(seedSrc),
    'seed identities must use reserved-example domains and phone ranges',
  );
});
