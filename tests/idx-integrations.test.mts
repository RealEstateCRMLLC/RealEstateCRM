import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';

// Rebuild of the lost tests/unit/idx-integrations class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). IDX = public MLS listing search. The rule it
// guarded: the public feed is a narrow, read-only whitelist — private
// seller/owner/agent data never rides along.

const searchSrc = readFileSync(
  new URL('../src/app/api/idx/search/route.ts', import.meta.url),
  'utf8',
);

test('public IDX search uses a column whitelist (no private fields)', () => {
  assert.ok(/select:\s*\{/.test(searchSrc), 'IDX search must select explicit columns');
  // The public set is listing-marketing data only.
  for (const forbidden of ['sellerName', 'ownerName', 'sellerPhone', 'sellerEmail', 'agentEmail', 'agentPhone', 'commission']) {
    assert.ok(!searchSrc.includes(forbidden), `public IDX must not expose ${forbidden}`);
  }
  // Sanity: the whitelist does carry the public essentials.
  for (const required of ['listPrice', 'address', 'bedrooms', 'photos']) {
    assert.ok(searchSrc.includes(required), `public IDX should include ${required}`);
  }
});

test('public IDX search is read-only', () => {
  assert.ok(!/export async function (POST|PUT|PATCH|DELETE)/.test(searchSrc), 'IDX search must not mutate');
});

test('no wildcard selects anywhere in the IDX surface', () => {
  const idxDir = new URL('../src/app/api/idx/', import.meta.url);
  for (const entry of readdirSync(idxDir, { withFileTypes: true })) {
    if (!entry.isFile()) continue;
    const src = readFileSync(new URL(entry.name, idxDir), 'utf8');
    assert.ok(!/select:\s*true/.test(src), `idx/${entry.name} must not select all columns`);
  }
});
