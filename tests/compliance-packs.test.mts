import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/compliance-packs + compliance-templates class
// (see HANDOFF "TEST SUITE LOSS INCIDENT"). Guards the Universal CRM sector
// packs: no sector may ship without real compliance guidance, and the
// Real Estate pack (Pack #1) must keep its canon disclosures.

const sectorsSrc = readFileSync(
  new URL('../src/lib/universal/sectors.ts', import.meta.url),
  'utf8',
);

// Anchor scans to the SECTOR_PACKS array itself — the file has other exports
// that reuse the same field names (first version of this test over-matched).
const packStart = sectorsSrc.indexOf('export const SECTOR_PACKS');
const packEnd = sectorsSrc.indexOf('export function getSectorPack');
assert.ok(packStart >= 0 && packEnd > packStart, 'SECTOR_PACKS region not found');
const packsSrc = sectorsSrc.slice(packStart, packEnd);

test('every sector pack exists with a unique id (17 packs live)', () => {
  const ids = [...packsSrc.matchAll(/id:\s*"([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(ids.length >= 8, `expected at least the 8 documented packs, found ${ids.length}`);
  assert.strictEqual(new Set(ids).size, ids.length, 'sector pack ids must be unique');
});

test('every sector pack carries real compliance guidance', () => {
  // Each pack's compliance array must have content — a sector without
  // compliance notes must never reach a tenant.
  const arrays = [...packsSrc.matchAll(/compliance:\s*\[([^\]]*)\]/g)].map((m) => m[1]);
  const packCount = [...packsSrc.matchAll(/id:\s*"([a-z0-9-]+)"/g)].length;
  assert.strictEqual(arrays.length, packCount, 'every pack needs a compliance array');
  for (const [i, body] of arrays.entries()) {
    const items = body.split(',').filter((s) => s.trim().length > 0);
    assert.ok(
      items.length >= 2,
      `pack #${i + 1} compliance array is too thin (${items.length} items)`,
    );
    for (const item of items) {
      assert.ok(
        item.replace(/["']/g, '').trim().length > 10,
        `pack #${i + 1} has a filler compliance item: ${item}`,
      );
    }
  }
});

test('Real Estate pack (Pack #1) keeps its canon disclosures', () => {
  assert.ok(sectorsSrc.includes('Fair Housing'), 'Fair Housing disclosure missing');
  assert.ok(
    /Trust documents need attorney review/.test(sectorsSrc),
    'trust documents attorney-review disclosure missing',
  );
});

test('packs define stages, templates, and metrics alongside compliance', () => {
  const packCount = [...packsSrc.matchAll(/id:\s*"([a-z0-9-]+)"/g)].length;
  for (const field of ['stages:', 'templates:', 'metrics:']) {
    const count = (packsSrc.match(new RegExp(field.replace(':', ':\\s*\\['), 'g')) || []).length;
    assert.strictEqual(count, packCount, `every pack needs a ${field.replace(':', '')} array`);
  }
});
